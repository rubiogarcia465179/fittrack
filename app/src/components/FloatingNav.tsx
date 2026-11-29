/**
 * R-200: barra de navegación flotante, translúcida (desenfoque real con
 * expo-blur) y redondeada, por encima del contenido, estilo iOS/Instagram.
 * Al bajar se hace un poco más pequeña y las otras pestañas se atenúan (solo
 * escala y opacidad, en el hilo nativo); al subir o al tocarla vuelve a crecer. Iconos vectoriales propios (SVG): línea fina, y
 * rellenos en la pestaña activa.
 */
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme-context';
import { motion, motionReduced, useNavCollapse } from '../lib/navScroll';
import { tick } from '../lib/haptics';
import { Fade } from './Fade';

export type NavTab = 'dashboard' | 'progress' | 'profile';
const TAB_W = 92;
/** Tamaño de la barra al bajar (como Safari: más pequeña, sigue usable). */
const COMPACT = 0.84;

export function FloatingNav({
  tabs,
  active,
  labels,
  onPick,
  onReselect,
}: {
  tabs: NavTab[];
  active: NavTab | null;
  labels: Record<NavTab, string> & { newDot: string };
  onPick: (t: NavTab) => void;
  /** Tocar la pestaña activa: si devuelve true, la app ya lo resolvió (volver a la raíz). */
  onReselect?: (t: NavTab) => boolean;
}) {
  const { p } = useTheme();
  const nav = useNavCollapse();
  const c = nav?.value ?? new Animated.Value(0);
  // Encoger = escala + bajar un poco, todo en el hilo nativo (sin cambiar
  // anchos ni altos: nada se recalcula fotograma a fotograma). Sin rebote.
  const scale = c.interpolate({ inputRange: [0, 1], outputRange: [1, COMPACT], extrapolate: 'clamp' });
  const lift = c.interpolate({ inputRange: [0, 1], outputRange: [0, 8], extrapolate: 'clamp' });
  const dim = c.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5], extrapolate: 'clamp' });
  // Resalte que se desliza de una pestaña a otra (como Instagram), con muelle.
  const idx = Math.max(0, active ? tabs.indexOf(active) : 0);
  const slide = useRef(new Animated.Value(idx)).current;
  useEffect(() => {
    motion(slide, idx, { damping: 18, stiffness: 240, mass: 0.8 }, Platform.OS !== 'web').start();
  }, [idx, slide]);
  const glowX = slide.interpolate({ inputRange: [0, Math.max(1, tabs.length - 1)], outputRange: [0, Math.max(1, tabs.length - 1) * TAB_W] });

  return (
    <View pointerEvents="box-none" style={styles.dock}>
      {/* Fundido (estilo iOS): el contenido se disuelve en el fondo antes de
          llegar a la barra, así nada asoma con bordes duros por detrás. */}
      <Fade color={p.bg} style={styles.scrim} />
      {/* Fuera: la sombra (sin recorte). Dentro: desenfoque + velo recortados a la cápsula. */}
      <Animated.View style={[styles.capsule, { transform: [{ translateY: lift }, { scale }] }]}>
        <View style={[StyleSheet.absoluteFill, styles.clip]}>
          <BlurView intensity={Platform.OS === 'ios' ? 60 : 40} tint="dark" style={StyleSheet.absoluteFill} />
          {/* Velo: contraste garantizado aunque el desenfoque no exista (Android viejo). */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(18,18,20,0.55)' }]} />
        </View>
        <View accessibilityRole="tablist" style={styles.row}>
          <View pointerEvents="none" style={styles.glowWrap}>
            <Animated.View style={[styles.glow, { opacity: active ? 1 : 0, transform: [{ translateX: glowX }] }]} />
          </View>
          {tabs.map((tb) => {
            const on = tb === active;
            return (
              <Animated.View key={tb} style={{ width: TAB_W, opacity: on ? 1 : dim }}>
                <NavButton
                  tab={tb}
                  on={on}
                  label={labels[tb]}
                  color={on ? p.text : 'rgba(255,255,255,0.62)'}
                  dot={tb === 'progress' && !!nav?.badge && !on}
                  dotColor={p.text}
                  newLabel={labels.newDot}
                  onPress={() => {
                    if (on) {
                      // Como Instagram, X y Google: tocar la pestaña activa = volver a su
                      // raíz (desde Historial/Ejercicios) o, si ya estás en ella, arriba.
                      tick();
                      if (!onReselect?.(tb)) nav?.scrollTop();
                      return;
                    }
                    nav?.expand();
                    tick();
                    onPick(tb);
                  }}
                />
              </Animated.View>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

/** Un botón: se hunde un poco al pulsar (muelle) y da un pequeño salto al activarse. */
function NavButton({
  tab,
  on,
  label,
  color,
  dot,
  dotColor,
  newLabel,
  onPress,
}: {
  tab: NavTab;
  on: boolean;
  label: string;
  color: string;
  dot: boolean;
  dotColor: string;
  /** Lo que lee VoiceOver con el punto ("nuevo"). */
  newLabel: string;
  onPress: () => void;
}) {
  const press = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const native = Platform.OS !== 'web';
  const wasOn = useRef(on);
  useEffect(() => {
    if (on && !wasOn.current && !motionReduced()) {
      pop.setValue(0.82);
      Animated.spring(pop, { toValue: 1, useNativeDriver: native, damping: 9, stiffness: 320, mass: 0.6 }).start();
    }
    wasOn.current = on;
  }, [on, pop, native]);
  const to = (v: number) => motion(press, motionReduced() ? 1 : v, { damping: 15, stiffness: 400, mass: 0.5 }, native).start();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={dot ? `${label}, ${newLabel}` : label}
      onPressIn={() => to(0.86)}
      onPressOut={() => to(1)}
      onPress={onPress}
      style={styles.tab}
    >
      <Animated.View style={{ transform: [{ scale: Animated.multiply(press, pop) }] }}>
        <NavIcon name={tab} active={on} color={color} hole="#141416" />
        {dot ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      </Animated.View>
    </Pressable>
  );
}

/** Iconos 24 × 24: entrenar (mancuerna), progreso (calendario), perfil (persona). */
function NavIcon({ name, active, color, hole }: { name: NavTab; active: boolean; color: string; hole: string }) {
  const sw = 1.9;
  const fill = active ? color : 'none';
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      {name === 'dashboard' ? (
        <>
          <Path d="M7.5 12h9" stroke={color} strokeWidth={sw + 0.4} strokeLinecap="round" />
          <Rect x={4.6} y={6.2} width={3.4} height={11.6} rx={1.5} stroke={color} strokeWidth={sw} fill={fill} />
          <Rect x={16} y={6.2} width={3.4} height={11.6} rx={1.5} stroke={color} strokeWidth={sw} fill={fill} />
          <Rect x={1.6} y={9} width={2.4} height={6} rx={1.1} stroke={color} strokeWidth={sw} fill={fill} />
          <Rect x={20} y={9} width={2.4} height={6} rx={1.1} stroke={color} strokeWidth={sw} fill={fill} />
        </>
      ) : name === 'progress' ? (
        <>
          <Rect x={3.4} y={5} width={17.2} height={15.6} rx={4} stroke={color} strokeWidth={sw} fill={fill} />
          <Path d="M8 2.9v4M16 2.9v4" stroke={color} strokeWidth={sw} strokeLinecap="round" />
          {active ? (
            <Path d="M8.4 13.4l2.4 2.4 4.8-4.9" stroke={hole} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : (
            <Path d="M3.6 9.6h16.8" stroke={color} strokeWidth={sw} />
          )}
        </>
      ) : (
        <>
          <Circle cx={12} cy={8} r={3.8} stroke={color} strokeWidth={sw} fill={fill} />
          <Path d="M4.6 20.4c0-3.9 3.3-6.4 7.4-6.4s7.4 2.5 7.4 6.4" stroke={color} strokeWidth={sw} strokeLinecap="round" fill={fill} />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 14, alignItems: 'center', zIndex: 40 },
  // Solo detrás de la barra (no llega al botón fijo de Inicio, que empieza más arriba).
  scrim: { position: 'absolute', left: 0, right: 0, bottom: -14, height: 92 },
  capsule: {
    height: 56,
    borderRadius: 28,
    paddingHorizontal: 6,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  clip: { borderRadius: 28, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  glowWrap: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  glow: { width: TAB_W - 10, height: 40, marginLeft: 5, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)' },
  tab: { height: 48, alignItems: 'center', justifyContent: 'center' },
  // Punto de "nuevo" (como X / Instagram), arriba a la derecha del icono.
  dot: { position: 'absolute', top: -1, right: -3, width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: '#141416' },
});
