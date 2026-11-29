/**
 * Fundido vertical de transparente (arriba) al color de fondo (abajo), sin
 * librerías: franjas con alfa y curva suave. Lo usan la barra flotante y el
 * botón fijo de Inicio para que el contenido se disuelva por detrás (R-200).
 */
import { View, type StyleProp, type ViewStyle } from 'react-native';

export function Fade({ color, style, steps = 12, max = 0.94 }: { color: string; style?: StyleProp<ViewStyle>; steps?: number; max?: number }) {
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  const n = m ? parseInt(m[1], 16) : 0;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (
    <View pointerEvents="none" style={style}>
      {Array.from({ length: steps }, (_, i) => {
        const a = Math.pow((i + 1) / steps, 1.6) * max;
        return <View key={i} style={{ flex: 1, backgroundColor: `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})` }} />;
      })}
    </View>
  );
}
