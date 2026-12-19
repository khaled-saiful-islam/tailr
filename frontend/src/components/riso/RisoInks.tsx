/**
 * The SVG filters the riso marks print through, mounted once for the whole app.
 * `#rough` roughens an ink edge (stamps, display numerals, hand-cut blocks) and
 * `#speckle` knocks tiny holes into a solid fill, as ink that didn't quite take.
 */
export function RisoInks() {
  return (
    <svg
      aria-hidden
      focusable="false"
      width="0"
      height="0"
      className="pointer-events-none absolute size-0 overflow-hidden"
    >
      <defs>
        <filter
          id="rough"
          x="-4%"
          y="-8%"
          width="108%"
          height="116%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.7"
            numOctaves={2}
            seed={4}
            result="t"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="t"
            scale={1.8}
            xChannelSelector="R"
            yChannelSelector="G"
            result="d"
          />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="1.1"
            numOctaves={2}
            seed={17}
            result="s"
          />
          <feColorMatrix
            in="s"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -12 0 0 0 9.9"
            result="m"
          />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
        <filter
          id="speckle"
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.95"
            numOctaves={2}
            seed={9}
            result="s"
          />
          <feColorMatrix
            in="s"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -11 0 0 0 8.9"
            result="m"
          />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}
