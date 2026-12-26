/** Light from the upper left on whatever is drawn: it darkens towards the ground, shines a little inside its upper edge, and gets some light back from below. */
/** `room`: how far around the shape is drawn too, as a part of its own size. The less, the cheaper is each picture of a movement. */
export const Clay = ({ id, deep, soft, room, much = 0.75 }: { id: string; deep: string; soft: number; room: number; much?: number }) => (
  <filter id={id} x={-room} y={-room} width={1 + 2 * room} height={1 + 2 * room} colorInterpolationFilters="sRGB">
    <feFlood floodColor="#000" /><feComposite in2="SourceAlpha" operator="out" result="around" />
    <feGaussianBlur in="around" stdDeviation={soft} /><feOffset dx={-soft * 0.5} dy={-soft} result="under" />
    <feFlood floodColor={deep} floodOpacity={much} /><feComposite in2="under" operator="in" result="shade" />
    <feGaussianBlur in="around" stdDeviation={soft * 0.3} result="rim" />
    <feFlood floodColor={deep} floodOpacity={much * 0.45} /><feComposite in2="rim" operator="in" result="edge" />
    <feGaussianBlur in="around" stdDeviation={soft * 0.14} /><feOffset dx={-soft * 0.06} dy={-soft * 0.2} result="low" />
    <feFlood floodColor="#fff" floodOpacity=".28" /><feComposite in2="low" operator="in" result="ground" />
    <feMerge result="all"><feMergeNode in="SourceGraphic" /><feMergeNode in="shade" /><feMergeNode in="edge" /><feMergeNode in="ground" /></feMerge>
    <feComposite in="all" in2="SourceAlpha" operator="in" />
  </filter>
);
