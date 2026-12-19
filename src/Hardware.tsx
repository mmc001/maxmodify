const range = (length: number) => Array.from({length}, (_, i) => i)

function Board() {
  return <g transform="translate(260 110) rotate(-14) skewX(12) scale(1 .86)">
    <rect x="-117" y="-67" width="234" height="145" rx="12" fill="#0a255d"/>
    <rect x="-117" y="-72" width="234" height="144" rx="12" fill="url(#pcb)" stroke="#679ffd" strokeWidth="2"/>
    {[-58,58].map(y => <g key={y}>
      {[-103,103].map(x => <circle key={x} cx={x} cy={y} r="6" fill="#112553" stroke="#a6cbff" strokeWidth="3"/>)}
      {range(17).map(i => <g key={i} transform={`translate(${i*11-88} ${y})`}>
        <path d={`M0 0v${-y*.28}l8 ${-y*.14}`} stroke="#79bdff" fill="none"/>
        <rect x="-4" y="-4" width="8" height="8" rx="2" fill="#ffcf72"/>
        <circle r="2.5" fill="#182949"/>
      </g>)}
    </g>)}
    <path d="M65 -35h33v10H79v10h19v10H79V5h19v10H79v10h19v10H65" fill="none" stroke="#ffc86f" strokeWidth="5"/>
    {[-40,37].map(y => range(12).map(i => <rect key={i} x={i*7-33} y={y} width="4" height="9" fill="#ffdc97"/>))}
    <rect x="-43" y="-39" width="103" height="80" rx="6" fill="#101f40"/>
    <rect x="-43" y="-44" width="103" height="80" rx="6" fill="url(#metal)" stroke="white"/>
    <g stroke="#324466" strokeWidth="4" fill="none" strokeLinecap="round">
      <path d="M-13 -10Q8 -29 29 -10M-6 -3Q8 -16 22 -3M1 4Q8 -2 15 4"/>
      <circle cx="8" cy="11" r="1.5"/>
    </g>
    <rect x="-123" y="-20" width="38" height="44" rx="4" fill="url(#metal)"/>
    <rect x="-126" y="-18" width="10" height="39" rx="5" fill="#16243d" stroke="#bed1f0" strokeWidth="3"/>
    {[-32,32].map(y => <g key={y}>
      <rect x="-84" y={y-10} width="21" height="20" rx="3" fill="#bac6de"/>
      <circle cx="-74" cy={y} r="7" fill="#19263f"/>
    </g>)}
    <rect x="-72" y="-12" width="12" height="22" fill="#111e38"/>
    <circle cx="-52" cy="-26" r="4" fill="#53ffca" stroke="#03b9a6" strokeWidth="2"/>
  </g>
}

function Relay() {
  return <g transform="translate(260 110) scale(.85) rotate(12) skewX(-8)">
    <rect x="-82" y="-80" width="170" height="172" rx="8" fill="#263147"/>
    <rect x="-92" y="-87" width="170" height="171" rx="7" fill="#697790"/>
    <rect x="-98" y="-91" width="170" height="168" rx="7" fill="url(#metal)" stroke="#94a2b9"/>
    {[-70,56].map(y => range(4).map(i => <g key={i} transform={`translate(${i*40-73} ${y})`}>
      <rect x="-16" y="-16" width="32" height="32" rx="5" fill="#78849a"/>
      <circle r="13" fill="#263147"/>
      <circle r="10" fill="url(#metal)"/>
      <path d="M-6 5L6 -5M-4 -5L4 5" stroke="#384257" strokeWidth="3"/>
    </g>))}
    <rect x="-102" y="-54" width="175" height="93" rx="5" fill="#1c2435"/>
    <rect x="-109" y="-61" width="175" height="92" rx="5" fill="#364156" stroke="#79869f"/>
    <rect x="-101" y="-52" width="104" height="74" rx="3" fill="#151e30"/>
    {range(3).map(i => <g key={i} transform={`translate(${i*33-98} -49)`}>
      <rect width="30" height="68" rx="3" fill="#b45108"/>
      <rect x="-3" y="-5" width="30" height="64" rx="3" fill="url(#switch)"/>
      <path d="M12 4v10" stroke="#7d3706" strokeWidth="3"/>
      {range(4).map(j=><path key={j} d={`M1 ${28+j*6}h22`} stroke="#b45309" strokeWidth="2"/>)}
    </g>)}
    <path d="M38 -45L17 -12H32L25 10L51 -23H35Z" fill="#ffc04f"/>
  </g>
}

export default function Hardware({iot}:{iot:boolean}) {
  return <svg className="art" viewBox="0 0 520 220" aria-hidden="true">
    <defs>
      <linearGradient id={iot?'pcb':'switch'} x2="1" y2="1">
        <stop stopColor={iot?'#3186ff':'#ffe391'}/><stop offset="1" stopColor={iot?'#123688':'#ff8b05'}/>
      </linearGradient>
      {iot && <linearGradient id="metal" x2=".4" y2="1">
        <stop stopColor="#fff"/><stop offset=".6" stopColor="#d7dfed"/><stop offset="1" stopColor="#9eabc2"/>
      </linearGradient>}
    </defs>
    {[1,-1].map(side=><g key={side} transform={`translate(260 110) scale(${side})`} stroke="currentColor" opacity=".44" strokeWidth="1.6" fill="none">
      <path d="M280 -68H195L150 -23H66M280 -34H208L167 7H78M240 37H184L149 72H70M265 68H204L160 24H83"/>
      {[[195,-68],[208,-34],[240,37],[204,68]].map(([x,y])=><circle key={x} cx={x} cy={y} r="4" fill="white"/>)}
    </g>)}
    <g style={{filter:'drop-shadow(0 12px 9px #142b5440)'}}>{iot?<Board/>:<Relay/>}</g>
  </svg>
}
