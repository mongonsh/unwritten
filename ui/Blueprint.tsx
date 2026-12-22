import { useId } from 'react'
// An axonometric machining center, drawn as a set of front, top and side projections.
export function Blueprint({ unit }: { unit: string }) {
  const uid = useId()
  const ticks = (n: number) => Array.from({ length: n }, (_, i) => i)
  const face = '#122f54',
    line = '#70b8f8',
    bright = '#aedbff',
    shade = '#091e39'
  return (
    <svg
      viewBox="0 0 530 268"
      className="blueprint"
      fill="none"
      stroke={line}
      strokeWidth=".9"
      strokeLinejoin="round"
      aria-hidden
    >
      <defs>
        <pattern
          id={uid + 'hatch'}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(30)"
        >
          <path d="M0 0v4" stroke="#61b5ff" strokeOpacity=".35" strokeWidth=".55" />
        </pattern>
        <linearGradient id={uid + 'roof'} x2=".4" y2="1">
          <stop stopColor="#12345b" />
          <stop offset="1" stopColor="#24538a" />
        </linearGradient>
        <linearGradient id={uid + 'glass'} x2="1" y2="1">
          <stop stopColor="#215183" />
          <stop offset=".5" stopColor="#0f2f53" />
          <stop offset="1" stopColor="#3271a6" />
        </linearGradient>
      </defs>
      <g strokeWidth=".65" opacity=".58">
        <path
          d="M17 195l369 52M22 179l363 51M16 240L518 17M304 263l208-92M28 44l470 66M106 18l407 57M61 66L200 4M86 24v224M431 31v181M332 54v201M171 6v176"
          strokeDasharray="4 5"
        />
        <path d="M54 67v133m-6-133h13m-13 133h13M88 225l231 33m-236-29 8-8m224 41 8-8M359 244l76-34m-72 39-8-10m76-34 8 10" />
        {[
          [29, 103],
          [143, 231],
          [490, 158],
          [385, 28],
          [53, 200],
          [431, 54],
          [300, 20],
          [471, 230],
          [51, 38],
        ].map(([x, y]) => (
          <path key={x} d={`M${x - 4} ${y}h8m-4-4v8`} />
        ))}
      </g>
      <g transform="matrix(1 .14 0 1 83 53)">
        <path d="M5 144v11h15v-6M220 147v10h17v-11" fill={shade} />
        <path fill={face} d="M0 0h248v147H0z" />
        <path d="M0 0h248v9H0zM0 136h248v11H0zM5 139h238v5H5zM6 14h34v118H6zM177 10v126M240 10v126M46 10v125" />
        <path d="M12 22h22v85H12zM10 18h26v94H10z" fill={'url(#' + uid + 'hatch)'} />
        {ticks(5).map((i) => (
          <path key={i} d={`M12 ${117 + i * 2.5}h21`} />
        ))}
        <path d="M50 14h124v116H50z" fill={shade} />
        <path d="M56 19h111v101H56z" fill={'url(#' + uid + 'glass)'} stroke={bright} />
        <path
          d="M56 96h111v24H56zM57 96l26-13h84M85 83V19m69 0v64M56 120l26-12h84M58 26h107M56 31h111"
          opacity=".8"
        />
        {ticks(7).map((i) => (
          <path key={i} d={`M59 ${98 + i * 3}h102`} opacity=".6" />
        ))}
        <g fill={face} stroke={bright}>
          <path d="M95 24h37v16l-5 4H99l-4-5zM101 44v10l5 3h15l5-3V44zM107 57v7l3 3h7l3-3v-7zM111 67v10l2 2 2-2V67z" />
          <path d="M99 29h29v9H99zM101 48h25m-25 3h25m-19 10h13M108 44v10m12-10v10" />
          <path d="M82 90l16-7h46v6l-13 7H82zM82 90h49l13-7m-13 7v6M99 87v-8h28v8zM102 82h22" />
        </g>
        <path d="M47 10h39v125H47zM145 10h32v125h-32z" fill={face} />
        <path d="M52 17h28v93H52zM151 17h20v93h-20z" fill={'url(#' + uid + 'glass)'} />
        <path d="M52 71l28-43m-28 49 28-43m71 35 20-31m-20 35 20-31" opacity=".6" />
        <path d="M49 14h34v99H49zM148 14h26v99h-26zM53 117h25v13H53zM151 117h19v13h-19z" />
        <path d="M82 62h7v25h-7zM142 62h6v25h-6zM47 133h130" fill="#3172ad" stroke={bright} />
        <path d="M182 19h52v104h-52zM183 119h51M188 124v7h41v-7M184 107h48" fill={shade} />
        <g transform="translate(179 24)">
          <path d="M0 0l7-4h58l-7 4zM58 0l7-4v76l-7 5z" fill={'url(#' + uid + 'roof)'} />
          <rect width="58" height="77" rx="2" fill="#183e65" stroke={bright} />
          <path d="M4 4h50v32H4zM8 8h34v24H8z" fill={shade} />
          <path d="M10 11h25M10 14h13M10 18h7m3 0h14M10 21h28M10 24h12M10 27h20" opacity=".8" />
          {ticks(6).map((i) => (
            <path key={i} d={`M46 ${8 + i * 4}h4v2h-4z`} />
          ))}
          {ticks(4).map((j) => (
            <g key={j}>
              {ticks(9).map((i) => (
                <path key={i} d={`M${5 + i * 5.5} ${41 + j * 4.5}h3v2.5h-3z`} />
              ))}
            </g>
          ))}
          <path d="M3 61h52M22 66h13v5H22z" />
          <circle cx="11" cy="68" r="4" fill="#4884bc" />
          <circle cx="47" cy="68" r="5" />
        </g>
        {ticks(15).map((i) => (
          <circle key={i} cx={8 + i * 16.5} cy="4.5" r=".9" />
        ))}
      </g>
      <g transform="matrix(1 .14 1 -.45 83 53)">
        <path d="M0 0h248v90H0z" fill={'url(#' + uid + 'roof)'} stroke={bright} />
        <path d="M6 6h236v78H6zM43 0v90M175 0v90M191 13h43v67h-43zM50 9h119v69H50z" />
        {ticks(11).map((i) => (
          <path key={i} d={`M${55 + i * 11} 18v54`} />
        ))}
        <path d="M12 10h24v67H12z" fill={'url(#' + uid + 'hatch)'} />
      </g>
      <g transform="matrix(1 -.45 0 1 331 87.72)">
        <path d="M0 0h90v147H0z" fill="#0b2543" stroke={bright} />
        <path d="M0 9h90M0 136h90M6 14h77v116H6zM12 18h41v109H12zM56 18h23v109H56zM33 18v109M37 57v16M29 57v16" />
        <path d="M60 24h15v50H60zM60 90h15v29H60z" fill={'url(#' + uid + 'hatch)'} />
        {ticks(12).map((i) => (
          <path key={i} d={`M61 ${27 + i * 3.8}h13`} />
        ))}
        <path d="M3 147v9h12v-9m55 0v9h12v-9M8 141h75" />
      </g>
      <g transform="translate(235 27)">
        <path d="M0 0l32-14 63 9v17L63 26 0 17Z" fill={face} />
        <path d="M0 0l63 9L95-5M63 9v17M5 4l53 8v10L5 14z" fill={'url(#' + uid + 'roof)'} />
        {ticks(9).map((i) => (
          <path key={i} d={`M${7 + i * 6} ${4 + i * 0.88}v10`} />
        ))}
      </g>
      <path d="M350 59v-9h5v10zM348 50V25h9v25zm0-8h9m-9-9h9" fill="#2c6498" />
      <path
        d="M196 144l45-42 56 8M196 144l74 10 157-78h49"
        stroke="#ffc260"
        strokeDasharray="3 3"
        strokeWidth="1.15"
      />
      <circle cx="196" cy="144" r="15" stroke="#ffbb4b" fill="#fdaa221c" />
      <circle cx="196" cy="144" r="8" fill="#ffab3733" stroke="#ffbf45" />
      <circle cx="196" cy="144" r="3" fill="#ffd37a" stroke="#fff4da" />
      <circle cx="476" cy="76" r="2" fill="#ffc260" stroke="none" />
      <text
        x="434"
        y="68"
        fontSize="10"
        letterSpacing="1"
        stroke="none"
        fill="#ffd089"
        fontFamily="monospace"
      >
        {unit}
      </text>
    </svg>
  )
}
