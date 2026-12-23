import { Wrench, Zap, Droplets } from 'lucide-react'

function House({x,y,color,roof}) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill={color} d="M0 90 100 0 200 90V300H0Z"/>
    <path fill="#103b37" opacity=".09" d="M100 0 200 90V300H100Z"/>
    <path d="M-10 96 100 -4 210 96" stroke={roof} strokeWidth="17" fill="none" strokeLinejoin="round"/>
    <circle cx="100" cy="64" r="20" fill={roof} stroke="white" strokeWidth="6"/>
    {[22,131].map(left => <g key={left} transform={`translate(${left} 108)`}>
      <rect width="47" height="62" fill="#367575" stroke="#fff9e9" strokeWidth="6"/>
      <path d="M23 0V62M0 30H47" stroke="#fff9e9" strokeWidth="4"/>
    </g>)}
    <path d="M73 300V219a27 27 0 0 1 54 0V300" fill={roof}/>
    <circle cx="115" cy="240" r="4" fill="#ffce77"/>
  </g>
}
export default function Neighborhood() {
  return <svg aria-hidden="true" viewBox="0 0 680 430" className="w-full mt-auto">
    <circle cx="490" cy="166" r="105" fill="#ffd58a"/>
    <path fill="#a3d9c6" d="M0 185Q180 80 350 250Q500 170 680 135V430H0Z"/>
    <path d="M78 118Q103 97 129 101T315 54 548 132" fill="none" stroke="#549e90" strokeWidth="2" strokeDasharray="6 8"/>
    <House x={-12} y={190} color="#ffb189" roof="#a54c35"/>
    <House x={470} y={179} color="#77bdb1" roof="#195452"/>
    <House x={222} y={116} color="#fff1d2" roof="#156762"/>
    {[[95,110,Droplets],[319,54,Wrench],[548,132,Zap]].map(([x,y,Icon]) =>
      <g key={x} transform={`translate(${x} ${y})`}>
        <path fill="white" d="M-13 27 0 44 13 27Z"/><circle r="33" fill="white"/>
        <Icon x="-16" y="-16" size={32} color="#126960"/>
      </g>)}
    {[13,194,451,653].map((x,i) => <g key={x}>
      <ellipse cx={x} cy={i%2 ? 281 : 316} rx="42" ry="89" fill={i%2 ? '#338d76' : '#479d7b'}/>
      <path d={`M${x} 430v-163m0 56 21-25m-21 57-23-32`} stroke="#164c46" strokeWidth="5"/>
    </g>)}
    <path fill="#13544d" d="M0 348Q65 324 87 380Q166 322 241 413Q316 402 385 413Q432 355 511 389Q567 305 680 365V430H0Z"/>
  </svg>
}
