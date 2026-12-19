import { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Cpu, Fan, Zap, X, RotateCcw, CirclePower } from 'lucide-react'
import Hardware from './Hardware'
import '@fontsource-variable/manrope'
import '@fontsource/jetbrains-mono/latin-500.css'

const labs = [
  {name:'IoT Simulator', icon:Cpu, description:'Adjust a temperature sensor and see how a smart fan responds to your automation rule.'},
  {name:'Electrical Control Simulator', icon:Zap, description:'Operate a motor starter and explore how a holding circuit and overload relay work together.'}
]

function Sensor(){
  const [temp,setTemp] = useState(24)
  const [limit,setLimit] = useState(30)
  const on = temp >= limit
  return <>
    <div className="output" aria-live="polite"><Fan className={on?'spin':''}/>Fan {on?'running':'off'}</div>
    <label>Temperature <b>{temp} °C</b>
      <input type="range" min="0" max="50" value={temp} onChange={e=>setTemp(+e.target.value)}/>
    </label>
    <label>Fan threshold <b>{limit} °C</b>
      <input type="range" min="0" max="50" value={limit} onChange={e=>setLimit(+e.target.value)}/>
    </label>
    <p>The fan runs when the temperature reaches or exceeds the threshold.</p>
    <button onClick={()=>{setTemp(24);setLimit(30)}}><RotateCcw size={16}/>Reset</button>
  </>
}

function Motor(){
  const [state,setState] = useState<'running'|'stopped'|'tripped'>('stopped')
  const tripped = state==='tripped'
  return <>
    <div className="output" aria-live="polite"><CirclePower/>{tripped?'Overload tripped':'Motor '+state}</div>
    <div className="row">
      <button disabled={state!=='stopped'} onClick={()=>setState('running')}>Start</button>
      <button disabled={state!=='running'} onClick={()=>setState('stopped')}>Stop</button>
      <button onClick={()=>setState(tripped?'stopped':'tripped')}>{tripped?'Reset relay':'Trip overload'}</button>
    </div>
    <p>{tripped?'The overload opened the circuit. Reset the relay, then press Start to restart.':state==='running'?'The holding contact keeps the motor running after you release Start. Stop or trip the relay to open the circuit.':'The contactor is open. Press Start to energize it and close the holding contact.'}</p>
  </>
}

export default function App(){
  const modal = useRef<HTMLDialogElement>(null)
  const [active,setActive] = useState<number|null>(null)
  function open(index:number){
    setActive(index)
    modal.current?.showModal()
  }
  return <>
    <header><nav>
      <strong><img src={import.meta.env.BASE_URL+'favicon.svg'} alt=""/>MaxModify</strong>
      <button className="guide" onClick={()=>open(2)}><BookOpen size={18}/>Quick guide</button>
    </nav></header>
    <main>
      <div className="intro">
        <span className="eyebrow">Simulation lab</span>
        <h1>Choose a simulator</h1>
        <p>Experiment with connected devices and control circuits right in your browser.</p>
      </div>
      <div className="cards">
        {labs.map(({name,icon:Icon,description},i)=><section key={name} className={i?'amber':''}>
          <div className="visual"><Hardware iot={!i}/></div>
          <div className="body">
            <h2><Icon size={24}/>{name}</h2>
            <p>{description}</p>
            <button aria-label={'Launch '+name} onClick={()=>open(i)}>Launch simulator <ArrowRight size={19}/></button>
          </div>
        </section>)}
      </div>
    </main>
    <footer>© 2026 MaxModify<a href="https://github.com/mmc001/maxmodify">View on GitHub <ArrowUpRight size={16}/></a></footer>
    <dialog ref={modal} aria-labelledby="title" onClose={()=>setActive(null)}>
      <button className="close" aria-label="Close" onClick={()=>modal.current?.close()}><X size={20}/></button>
      <h2 id="title">{active===null?'':labs[active]?.name??'Quick guide'}</h2>
      {active===0?<Sensor/>:active===1?<Motor/>:active===2?<><h3>IoT Simulator</h3><p>Raise the temperature to 30 °C to start the fan. Move the threshold above the temperature to turn it off.</p>
      <h3>Electrical Control Simulator</h3><p>Press Start, then Trip overload. Reset the relay and observe whether the motor restarts on its own.</p>
      <p>Both demos use simplified models. Closing a demo resets its settings.</p></>:null}
    </dialog>
  </>
}
