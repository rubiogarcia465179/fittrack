/**
 * R-200: la barra flotante se encoge al bajar y crece al subir (como Safari en
 * iOS), con histéresis (28 px seguidos) y sin contar el rebote. Las pantallas pasan su `onScroll` con `useNavScroll()`; la barra lee
 * `useNavCollapse()` (0 = grande, 1 = pequeña). Sin proveedor (web pública)
 * no hace nada.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/** "Reducir movimiento" del sistema: sin muelles ni saltos (accesibilidad). */
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => (reduceMotion = !!v)).catch(() => undefined);
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => (reduceMotion = !!v));
export const motionReduced = () => reduceMotion;
/** Muelle normal, o un fundido corto si el usuario pidió menos movimiento. */
export function motion(value: Animated.Value, toValue: number, cfg: { damping: number; stiffness: number; mass: number }, useNativeDriver: boolean) {
  return reduceMotion
    ? Animated.timing(value, { toValue, duration: 120, useNativeDriver })
    : Animated.spring(value, { toValue, useNativeDriver, ...cfg });
}

/** Espacio que dejan las pantallas al final para que la barra no tape nada. */
export const NAV_SPACE = 104;

type Scroller = { scrollTo?: (o: { y: number; animated?: boolean }) => void; scrollToOffset?: (o: { offset: number; animated?: boolean }) => void } | null;
type Ctx = {
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  value: Animated.Value;
  expand: () => void;
  /** La pantalla visible registra su ScrollView (tocar la pestaña activa = arriba). */
  register: (s: Scroller) => void;
  scrollTop: () => void;
  /** Punto de "nuevo" en Progreso tras guardar un entreno (como X / Instagram). */
  badge: boolean;
  setBadge: (on: boolean) => void;
};
const NavCtx = createContext<Ctx | null>(null);

/** Distancia seguida en un mismo sentido antes de cambiar de tamaño (sin parpadeos). */
const HYST = 28;
/** Por debajo de esto la barra siempre está grande. */
const TOP = 40;
/** Páginas que apenas se desplazan: la barra no se encoge nunca. */
const MIN_RANGE = 140;

export function NavScrollProvider({ children }: { children: ReactNode }) {
  const value = useRef(new Animated.Value(0)).current;
  const state = useRef(0);
  /** Último y visto y punto donde empezó el sentido actual (null = pantalla nueva). */
  const last = useRef<number | null>(null);
  const anchor = useRef(0);
  const dir = useRef(0);
  const scroller = useRef<Scroller>(null);
  const [badge, setBadge] = useState(false);
  const ctx = useMemo<Ctx>(() => {
    const set = (to: number) => {
      if (state.current === to) return;
      state.current = to;
      // Solo transformaciones (escala y desplazamiento) en el hilo nativo: sin
      // recalcular el diseño en cada fotograma y sin rebote que se pase de largo.
      value.stopAnimation();
      Animated.timing(value, {
        toValue: to,
        duration: reduceMotion ? 0 : 240,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    };
    return {
      value,
      badge,
      setBadge,
      register: (sc) => {
        scroller.current = sc;
        // Otra pantalla: su desplazamiento no tiene nada que ver con el anterior.
        last.current = null;
        set(0);
      },
      scrollTop: () => {
        const sc = scroller.current;
        sc?.scrollTo?.({ y: 0, animated: true });
        sc?.scrollToOffset?.({ offset: 0, animated: true });
        last.current = null;
        set(0);
      },
      expand: () => set(0),
      onScroll: (e) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        const max = (contentSize?.height ?? 0) - (layoutMeasurement?.height ?? 0);
        // El rebote de iOS (arriba o abajo del todo) no cuenta como "subir/bajar".
        const y = Math.min(Math.max(contentOffset.y, 0), Math.max(max, 0));
        const prev = last.current;
        last.current = y;
        if (prev === null) {
          anchor.current = y;
          dir.current = 0;
          return;
        }
        if (max < MIN_RANGE || y < TOP) {
          anchor.current = y;
          set(0);
          return;
        }
        const d = Math.sign(y - prev);
        if (d === 0) return;
        if (d !== dir.current) {
          dir.current = d;
          anchor.current = prev;
        }
        const run = y - anchor.current;
        if (run > HYST) set(1);
        else if (run < -HYST) set(0);
      },
    };
  }, [value, badge]);
  return <NavCtx.Provider value={ctx}>{children}</NavCtx.Provider>;
}

const noop = () => undefined;
/** Para el `onScroll` de un ScrollView/FlatList (con scrollEventThrottle 16). */
export function useNavScroll() {
  return useContext(NavCtx)?.onScroll ?? noop;
}
export function useNavCollapse() {
  return useContext(NavCtx);
}
/** Registra el ScrollView de la pantalla para "tocar la pestaña activa = arriba". */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useScrollTopRef(ref: { current: any }) {
  const ctx = useContext(NavCtx);
  useEffect(() => {
    ctx?.register(ref.current);
    return () => ctx?.register(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref.current]);
}
