import Svg, { Circle, Text as SvgText } from "react-native-svg";

import { lunara } from "@/constants/lunara";

export function CycleRing({ day, cycleLength, phase }: { day: number; cycleLength: number; phase: string }) {
  const size = 180;
  const radius = 70;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const completion = Math.min(day / cycleLength, 1);
  const dashOffset = circumference * (1 - completion);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={center} cy={center} r={radius} fill="none" stroke={lunara.blush} strokeWidth={13} />
      <Circle cx={center} cy={center} r={radius} fill="none" stroke={lunara.plum} strokeWidth={13} strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={dashOffset} transform={`rotate(-90 ${center} ${center})`} />
      <SvgText x={center} y={82} textAnchor="middle" fill={lunara.plumDark} fontFamily={lunara.serif} fontSize={46} fontWeight="700">{day}</SvgText>
      <SvgText x={center} y={108} textAnchor="middle" fill={lunara.muted} fontSize={11} fontWeight="700" letterSpacing={1.4}>CYCLE DAY</SvgText>
      <SvgText x={center} y={132} textAnchor="middle" fill={lunara.plum} fontSize={12} fontWeight="700">{phase}</SvgText>
    </Svg>
  );
}
