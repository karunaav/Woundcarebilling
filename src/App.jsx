import { useState, useEffect, useRef } from "react";

const DECISION = {
  auto_accept:     { bg: "#eaf3de", border: "#639922", text: "#27500a", label: "Auto-accept",     icon: "✓", chart: "#639922" },
  flag_for_review: { bg: "#faeeda", border: "#ba7517", text: "#633806", label: "Flag for review", icon: "⚠", chart: "#ba7517" },
  reject:          { bg: "#fcebeb", border: "#a32d2d", text: "#501313", label: "Reject",           icon: "✕", chart: "#a32d2d" },
};
const ds = (d) => DECISION[d] || DECISION.flag_for_review;

function Badge({ decision, small }) {
  const s = ds(decision);
  return (
    <span style={{
      display:"inline-flex",alignItems:"center",gap:4,
      padding: small?"2px 8px":"4px 11px",
      borderRadius:20,fontSize:small?11:12,fontWeight:500,
      background:s.bg,border:`1px solid ${s.border}`,color:s.text,whiteSpace:"nowrap"
    }}>{s.icon} {s.label}</span>
  );
}

// ── Donut chart (pure SVG) ────────────────────────────────────────────────────
function DonutChart({ data, size=160 }) {
  const total = data.reduce((s,d)=>s+d.value,0);
  if (!total) return null;
  let angle = -90;
  const cx = size/2, cy = size/2, r = size*0.36, stroke = size*0.14;
  const slices = data.map(d => {
    const pct = d.value/total;
    const deg = pct*360;
    const start = angle;
    angle += deg;
    const r1 = (start*Math.PI)/180, r2 = ((start+deg)*Math.PI)/180;
    const x1=cx+r*Math.cos(r1),y1=cy+r*Math.sin(r1);
    const x2=cx+r*Math.cos(r2),y2=cy+r*Math.sin(r2);
    const large = deg>180?1:0;
    return { ...d, path:`M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`, pct };
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {slices.map((s,i) => (
        <path key={i} d={s.path} fill="none" stroke={s.color}
          strokeWidth={stroke} strokeLinecap="butt" opacity={0.9}/>
      ))}
      <text x={cx} y={cy-8} textAnchor="middle" fontSize={size*0.18} fontWeight="600" fill="#111">{total}</text>
      <text x={cx} y={cy+12} textAnchor="middle" fontSize={size*0.09} fill="#888">patients</text>
    </svg>
  );
}

// ── Bar chart (pure SVG) ──────────────────────────────────────────────────────
function FacilityBar({ patients }) {
  const facs = ["Facility A","Facility B","Facility C"];
  const data = facs.map(f => {
    const fp = patients.filter(p=>p.facility===f);
    return {
      name: f.replace("Facility ","Fac. "),
      accept: fp.filter(p=>p.decision==="auto_accept").length,
      flag:   fp.filter(p=>p.decision==="flag_for_review").length,
      reject: fp.filter(p=>p.decision==="reject").length,
      total:  fp.length,
    };
  });
  const maxVal = Math.max(...data.map(d=>d.total));
  const w=440, h=140, pad=40, barH=28, gap=16;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{overflow:"visible"}}>
      {data.map((d,i) => {
        const y = pad + i*(barH+gap);
        const aw = (d.accept/maxVal)*(w-pad-80);
        const fw = (d.flag/maxVal)*(w-pad-80);
        const rw = (d.reject/maxVal)*(w-pad-80);
        return (
          <g key={i}>
            <text x={0} y={y+18} fontSize={11} fill="#666">{d.name}</text>
            <rect x={pad} y={y} width={aw} height={barH} fill="#639922" rx={3}/>
            <rect x={pad+aw} y={y} width={fw} height={barH} fill="#ba7517" rx={3}/>
            <rect x={pad+aw+fw} y={y} width={rw} height={barH} fill="#a32d2d" rx={3}/>
            <text x={pad+aw+fw+rw+6} y={y+18} fontSize={11} fill="#888">{d.total}</text>
          </g>
        );
      })}
      <g transform={`translate(${pad},${h-8})`}>
        {[["#639922","Accept"],["#ba7517","Flag"],["#a32d2d","Reject"]].map(([c,l],i)=>(
          <g key={i} transform={`translate(${i*80},0)`}>
            <rect width={10} height={10} fill={c} rx={2}/>
            <text x={14} y={9} fontSize={10} fill="#666">{l}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

// ── Wound type breakdown ──────────────────────────────────────────────────────
function WoundTypeChart({ patients }) {
  const types = {};
  patients.forEach(p => {
    if (p.wound_type) {
      const t = p.wound_type.replace(/_/g," ");
      types[t] = (types[t]||0)+1;
    }
  });
  const sorted = Object.entries(types).sort((a,b)=>b[1]-a[1]);
  const max = sorted[0]?.[1]||1;
  const colors = ["#378add","#639922","#ba7517","#a32d2d","#7f77dd","#1d9e75","#d85a30"];
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {sorted.map(([type,count],i)=>(
        <div key={type} style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{fontSize:12,color:"#666",width:130,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{type}</div>
          <div style={{flex:1,background:"#f0f0ef",borderRadius:4,height:18,overflow:"hidden"}}>
            <div style={{width:`${(count/max)*100}%`,height:"100%",background:colors[i%colors.length],borderRadius:4,transition:"width .4s"}}/>
          </div>
          <div style={{fontSize:12,color:"#888",width:20,textAlign:"right"}}>{count}</div>
        </div>
      ))}
    </div>
  );
}

// ── Mini sparkline ────────────────────────────────────────────────────────────
function Sparkline({ values, color }) {
  if (!values||values.length<2) return null;
  const max=Math.max(...values),min=Math.min(...values);
  const w=80,h=30;
  const pts = values.map((v,i)=>{
    const x=(i/(values.length-1))*w;
    const y=h-((v-min)/(max-min||1))*(h-4)-2;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={w} height={h}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, pct, color, active, onClick, trend }) {
  return (
    <div onClick={onClick} style={{
      flex:"1 1 130px",padding:"16px",borderRadius:12,cursor:"pointer",
      background: active?color.bg:"#fff",
      border:`1.5px solid ${active?color.border:"rgba(0,0,0,0.08)"}`,
      transition:"all .15s",boxShadow: active?"none":"0 1px 4px rgba(0,0,0,0.06)",
    }}>
      <div style={{fontSize:12,color:active?color.text:"#888",marginBottom:4}}>{label}</div>
      <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between"}}>
        <div>
          <div style={{fontSize:32,fontWeight:700,color:active?color.text:"#111",lineHeight:1}}>{value}</div>
          {pct && <div style={{fontSize:11,color:active?color.text:"#aaa",marginTop:3}}>{pct} of total</div>}
        </div>
        {trend && <Sparkline values={trend} color={active?color.border:"#ccc"}/>}
      </div>
    </div>
  );
}

// ── AI Drawer ─────────────────────────────────────────────────────────────────
function Drawer({ patient, onClose }) {
  const [aiState, setAiState] = useState("idle");
  const [aiData, setAiData]   = useState(null);
  const s = ds(patient.decision);

  const runAI = async () => {
    setAiState("loading"); setAiData(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({
          model:"claude-sonnet-4-6", max_tokens:1000,
          messages:[{ role:"user", content:
            `You are a wound care specialist. Extract structured wound data from this clinical note.
Return ONLY valid JSON, no markdown, no explanation.

NOTE:
${patient.note_snippet}

Return exactly:
{"wound_type":"string or null","stage":"number or null","location":"string or null","length_cm":"number or null","width_cm":"number or null","depth_cm":"number or null","drainage":"none|light|moderate|heavy or null","confidence":"high|medium|low","summary":"one sentence"}`
          }]
        })
      });
      const data = await res.json();
      const raw = data.content?.find(b=>b.type==="text")?.text||"{}";
      setAiData(JSON.parse(raw.replace(/```json|```/g,"").trim()));
      setAiState("done");
    } catch { setAiState("error"); }
  };

  const woundFields = [
    ["Wound type",  patient.wound_type?.replace(/_/g," "), !patient.wound_type],
    ["Stage",       patient.stage!=null?`Stage ${patient.stage}`:null, patient.stage==null],
    ["Location",    patient.location, !patient.location],
    ["Length",      patient.length_cm!=null?`${patient.length_cm} cm`:null, patient.length_cm==null],
    ["Width",       patient.width_cm!=null?`${patient.width_cm} cm`:null, patient.width_cm==null],
    ["Depth",       patient.depth_cm!=null?`${patient.depth_cm} cm`:null, patient.depth_cm==null],
    ["Drainage",    patient.drainage, !patient.drainage],
    ["Source",      patient.extraction_source, false],
  ];

  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:200,display:"flex",justifyContent:"flex-end"}}>
      <div onClick={e=>e.stopPropagation()} style={{
        width:500,maxWidth:"96vw",height:"100vh",overflowY:"auto",
        background:"#fff",padding:"28px 24px",display:"flex",flexDirection:"column",gap:16,
        boxShadow:"-6px 0 32px rgba(0,0,0,0.1)",
      }}>
        {/* Header */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <div style={{fontSize:20,fontWeight:700}}>{patient.name}</div>
            <div style={{fontSize:13,color:"#888",marginTop:3}}>
              {patient.patient_id} · {patient.facility}
              {patient.is_new_admission&&<span style={{marginLeft:8,fontSize:11,padding:"1px 7px",borderRadius:20,background:"#e6f1fb",color:"#185fa5",border:"1px solid #b5d4f4"}}>New admission</span>}
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:"none",fontSize:22,cursor:"pointer",color:"#aaa"}}>✕</button>
        </div>

        {/* Decision banner */}
        <div style={{padding:"14px 16px",borderRadius:10,background:s.bg,border:`1px solid ${s.border}`}}>
          <div style={{marginBottom:8}}><Badge decision={patient.decision}/></div>
          <p style={{fontSize:13,color:s.text,lineHeight:1.6,margin:0}}>{patient.reason}</p>
        </div>

        {/* Coverage + Dx pills */}
        <div style={{display:"flex",gap:10}}>
          {[
            ["Medicare Part B", patient.has_medicare_b?"Active ✓":"Not active ✕", patient.has_medicare_b],
            ["Wound diagnosis", patient.has_wound_dx?"Confirmed ✓":"Not found ✕", patient.has_wound_dx],
          ].map(([label,val,ok])=>(
            <div key={label} style={{flex:1,padding:"10px 13px",borderRadius:8,background:ok?"#eaf3de":"#fcebeb",border:`1px solid ${ok?"#639922":"#a32d2d"}`}}>
              <div style={{fontSize:11,color:ok?"#27500a":"#501313",marginBottom:2}}>{label}</div>
              <div style={{fontSize:14,fontWeight:600,color:ok?"#27500a":"#501313"}}>{val}</div>
            </div>
          ))}
        </div>

        {/* ICD code */}
        {patient.wound_dx&&(
          <div style={{fontSize:12,color:"#555",background:"#f9f9f8",padding:"8px 12px",borderRadius:6,fontFamily:"monospace"}}>{patient.wound_dx}</div>
        )}

        {/* Flags */}
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {patient.is_multi_wound&&<span style={{fontSize:11,padding:"3px 10px",borderRadius:20,background:"#faeeda",color:"#633806",border:"1px solid #ba7517"}}>Multi-wound</span>}
          {patient.data_conflict&&<span style={{fontSize:11,padding:"3px 10px",borderRadius:20,background:"#fcebeb",color:"#501313",border:"1px solid #a32d2d"}}>Measurement conflict</span>}
          {patient.is_envive_note&&<span style={{fontSize:11,padding:"3px 10px",borderRadius:20,background:"#eeedfe",color:"#3c3489",border:"1px solid #7f77dd"}}>Envive format</span>}
        </div>

        {/* Wound fields */}
        <div>
          <div style={{fontSize:13,fontWeight:600,marginBottom:8,color:"#333"}}>Wound documentation</div>
          <div style={{borderRadius:8,border:"0.5px solid rgba(0,0,0,0.1)",overflow:"hidden"}}>
            {woundFields.map(([label,value,missing],i)=>(
              <div key={label} style={{
                display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"9px 14px",
                borderBottom:i<woundFields.length-1?"0.5px solid rgba(0,0,0,0.07)":"none",
                background:missing?"#fffbf4":"#fff",
              }}>
                <span style={{fontSize:13,color:"#666"}}>{label}</span>
                <span style={{fontSize:13,fontWeight:missing?400:500,color:missing?"#ba7517":"#111"}}>{value||"—"}</span>
              </div>
            ))}
          </div>
        </div>

        {/* AI re-analysis */}
        {(patient.is_envive_note||patient.decision==="flag_for_review")&&(
          <div>
            <div style={{fontSize:13,fontWeight:600,marginBottom:8}}>AI re-analysis</div>
            <p style={{fontSize:12,color:"#888",marginBottom:10,lineHeight:1.5}}>
              {patient.is_envive_note?"Envive narrative format detected.":"Missing fields detected."} Claude can extract from the raw note.
            </p>
            <button onClick={runAI} disabled={aiState==="loading"} style={{
              width:"100%",padding:"11px 16px",borderRadius:8,
              border:"1px solid #7f77dd",cursor:aiState==="loading"?"wait":"pointer",
              background:aiState==="loading"?"#f5f5ff":"#eeedfe",
              color:"#3c3489",fontWeight:600,fontSize:13,
            }}>
              {aiState==="loading"?"Analyzing with Claude...":"Re-analyze with Claude AI ↗"}
            </button>
            {aiState==="done"&&aiData&&(
              <div style={{marginTop:12,borderRadius:8,padding:"14px 16px",border:"1px solid #7f77dd",background:"#f5f4ff"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                  <span style={{fontSize:12,fontWeight:600,color:"#3c3489"}}>Claude extracted:</span>
                  <span style={{fontSize:11,padding:"2px 8px",borderRadius:20,
                    background:aiData.confidence==="high"?"#eaf3de":aiData.confidence==="medium"?"#faeeda":"#fcebeb",
                    color:aiData.confidence==="high"?"#27500a":aiData.confidence==="medium"?"#633806":"#501313",
                    border:`1px solid ${aiData.confidence==="high"?"#639922":aiData.confidence==="medium"?"#ba7517":"#a32d2d"}`
                  }}>{aiData.confidence} confidence</span>
                </div>
                {[["Wound type",aiData.wound_type],["Stage",aiData.stage!=null?`Stage ${aiData.stage}`:null],
                  ["Location",aiData.location],["Length",aiData.length_cm!=null?`${aiData.length_cm} cm`:null],
                  ["Width",aiData.width_cm!=null?`${aiData.width_cm} cm`:null],
                  ["Depth",aiData.depth_cm!=null?`${aiData.depth_cm} cm`:null],
                  ["Drainage",aiData.drainage]
                ].filter(([,v])=>v!=null).map(([label,val])=>(
                  <div key={label} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"0.5px solid #c8c4f0",fontSize:13}}>
                    <span style={{color:"#534ab7"}}>{label}</span>
                    <span style={{fontWeight:500,color:"#26215c"}}>{String(val)}</span>
                  </div>
                ))}
                {aiData.summary&&<p style={{marginTop:10,fontSize:12,color:"#534ab7",lineHeight:1.6}}>{aiData.summary}</p>}
              </div>
            )}
            {aiState==="error"&&<p style={{marginTop:8,fontSize:12,color:"#a32d2d",background:"#fcebeb",padding:"8px 12px",borderRadius:6}}>AI analysis failed. Check your network.</p>}
          </div>
        )}

        {/* Raw note */}
        {patient.note_snippet&&(
          <details>
            <summary style={{fontSize:12,color:"#aaa",cursor:"pointer"}}>Raw note text</summary>
            <pre style={{marginTop:8,fontSize:11,color:"#555",background:"#f9f9f8",padding:12,borderRadius:6,whiteSpace:"pre-wrap",wordBreak:"break-word",lineHeight:1.6,maxHeight:250,overflowY:"auto"}}>{patient.note_snippet}</pre>
          </details>
        )}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [patients, setPatients]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [selected, setSelected]   = useState(null);
  const [decFilter, setDecFilter] = useState("all");
  const [facFilter, setFacFilter] = useState("all");
  const [search, setSearch]       = useState("");
  const [sortField, setSortField] = useState("decision");
  const [sortDir, setSortDir]     = useState("asc");
  const [tab, setTab]             = useState("table"); // table | analytics

  useEffect(()=>{
    fetch("/output.json")
      .then(r=>{ if(!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(d=>{ setPatients(d); setLoading(false); })
      .catch(e=>{ setError(e.message); setLoading(false); });
  },[]);

  if(loading) return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",fontSize:15,color:"#888"}}>Loading patient data...</div>;
  if(error) return <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100vh",gap:12}}>
    <div style={{fontSize:15,color:"#a32d2d"}}>Could not load output.json</div>
    <div style={{fontSize:13,color:"#888"}}>Run <code>python extract.py</code> then <code>copy output.json dashboard\public\output.json</code></div>
  </div>;

  const counts = {
    total:           patients.length,
    auto_accept:     patients.filter(p=>p.decision==="auto_accept").length,
    flag_for_review: patients.filter(p=>p.decision==="flag_for_review").length,
    reject:          patients.filter(p=>p.decision==="reject").length,
  };

  const facilities = [...new Set(patients.map(p=>p.facility))].sort();
  const decOrder   = {auto_accept:0,flag_for_review:1,reject:2};

  const filtered = patients
    .filter(p=>decFilter==="all"||p.decision===decFilter)
    .filter(p=>facFilter==="all"||p.facility===facFilter)
    .filter(p=>{
      if(!search) return true;
      const q=search.toLowerCase();
      return (p.name||"").toLowerCase().includes(q)||(p.patient_id||"").toLowerCase().includes(q)||(p.wound_type||"").toLowerCase().includes(q)||(p.location||"").toLowerCase().includes(q);
    })
    .sort((a,b)=>{
      let av=sortField==="decision"?decOrder[a.decision]:a[sortField]??"";
      let bv=sortField==="decision"?decOrder[b.decision]:b[sortField]??"";
      if(av<bv) return sortDir==="asc"?-1:1;
      if(av>bv) return sortDir==="asc"?1:-1;
      return 0;
    });

  const toggleSort = f=>{ if(sortField===f) setSortDir(d=>d==="asc"?"desc":"asc"); else{setSortField(f);setSortDir("asc");} };
  const toggleDec  = d=>setDecFilter(f=>f===d?"all":d);
  const pct        = n=>counts.total?`${Math.round(n/counts.total*100)}%`:"—";
  const Arrow      = ({f})=>sortField!==f?<span style={{color:"#ddd"}}> ↕</span>:<span> {sortDir==="asc"?"↑":"↓"}</span>;

  // Analytics data
  const mcbPatients    = patients.filter(p=>p.has_medicare_b);
  const woundPatients  = patients.filter(p=>p.has_wound_dx);
  const envivePatients = patients.filter(p=>p.is_envive_note);
  const newAdmissions  = patients.filter(p=>p.is_new_admission);

  return (
    <div style={{minHeight:"100vh",background:"#f5f5f4"}}>
      {/* Top bar */}
      <div style={{background:"#fff",borderBottom:"0.5px solid rgba(0,0,0,0.1)",padding:"0 32px",height:52,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:28,height:28,borderRadius:6,background:"#eaf3de",border:"1px solid #639922",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>✚</div>
          <span style={{fontWeight:700,fontSize:15}}>Wound Care Billing</span>
          <span style={{color:"#aaa",fontSize:13}}>Medicare Part B · {counts.total} patients</span>
        </div>
        <div style={{display:"flex",gap:4}}>
          {["table","analytics"].map(t=>(
            <button key={t} onClick={()=>setTab(t)} style={{
              padding:"6px 14px",borderRadius:8,border:"none",cursor:"pointer",fontSize:13,fontWeight:500,
              background:tab===t?"#111":"transparent",color:tab===t?"#fff":"#666",
            }}>{t==="table"?"Patient table":"Analytics"}</button>
          ))}
        </div>
        <span style={{fontSize:12,color:"#bbb"}}>{facilities.join(" · ")}</span>
      </div>

      <div style={{maxWidth:1200,margin:"0 auto",padding:"28px 24px"}}>

        {/* Stat cards */}
        <div style={{display:"flex",gap:12,marginBottom:24,flexWrap:"wrap"}}>
          <StatCard label="Total patients" value={counts.total}
            color={{bg:"#f9f9f8",border:"rgba(0,0,0,0.12)",text:"#111"}}
            active={decFilter==="all"} onClick={()=>setDecFilter("all")}/>
          <StatCard label="Auto-accept" value={counts.auto_accept} pct={pct(counts.auto_accept)}
            color={DECISION.auto_accept} active={decFilter==="auto_accept"} onClick={()=>toggleDec("auto_accept")}/>
          <StatCard label="Flag for review" value={counts.flag_for_review} pct={pct(counts.flag_for_review)}
            color={DECISION.flag_for_review} active={decFilter==="flag_for_review"} onClick={()=>toggleDec("flag_for_review")}/>
          <StatCard label="Reject" value={counts.reject} pct={pct(counts.reject)}
            color={DECISION.reject} active={decFilter==="reject"} onClick={()=>toggleDec("reject")}/>
        </div>

        {tab==="analytics" ? (
          /* ── ANALYTICS TAB ── */
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>

            {/* Donut */}
            <div style={{background:"#fff",borderRadius:12,border:"0.5px solid rgba(0,0,0,0.08)",padding:20}}>
              <div style={{fontSize:13,fontWeight:600,marginBottom:16}}>Routing distribution</div>
              <div style={{display:"flex",alignItems:"center",gap:24}}>
                <DonutChart size={160} data={[
                  {value:counts.auto_accept,     color:"#639922"},
                  {value:counts.flag_for_review, color:"#ba7517"},
                  {value:counts.reject,          color:"#a32d2d"},
                ]}/>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  {[["Auto-accept","#639922",counts.auto_accept],["Flag for review","#ba7517",counts.flag_for_review],["Reject","#a32d2d",counts.reject]].map(([l,c,v])=>(
                    <div key={l} style={{display:"flex",alignItems:"center",gap:8}}>
                      <div style={{width:10,height:10,borderRadius:2,background:c}}/>
                      <span style={{fontSize:12,color:"#666"}}>{l}</span>
                      <span style={{fontSize:12,fontWeight:600,color:"#111",marginLeft:"auto",paddingLeft:16}}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Facility breakdown */}
            <div style={{background:"#fff",borderRadius:12,border:"0.5px solid rgba(0,0,0,0.08)",padding:20}}>
              <div style={{fontSize:13,fontWeight:600,marginBottom:16}}>By facility</div>
              <FacilityBar patients={patients}/>
            </div>

            {/* Wound types */}
            <div style={{background:"#fff",borderRadius:12,border:"0.5px solid rgba(0,0,0,0.08)",padding:20}}>
              <div style={{fontSize:13,fontWeight:600,marginBottom:16}}>Wound types</div>
              <WoundTypeChart patients={patients}/>
            </div>

            {/* Pipeline stats */}
            <div style={{background:"#fff",borderRadius:12,border:"0.5px solid rgba(0,0,0,0.08)",padding:20}}>
              <div style={{fontSize:13,fontWeight:600,marginBottom:16}}>Pipeline stats</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                {[
                  ["Medicare B patients", mcbPatients.length, "#639922"],
                  ["Active wound dx",     woundPatients.length, "#378add"],
                  ["Envive notes",        envivePatients.length, "#7f77dd"],
                  ["New admissions",      newAdmissions.length, "#ba7517"],
                ].map(([label,val,color])=>(
                  <div key={label} style={{padding:"12px 14px",borderRadius:8,background:"#f9f9f8",border:"0.5px solid rgba(0,0,0,0.08)"}}>
                    <div style={{fontSize:11,color:"#888",marginBottom:4}}>{label}</div>
                    <div style={{fontSize:24,fontWeight:700,color}}>{val}</div>
                  </div>
                ))}
              </div>

              {/* Drainage breakdown */}
              <div style={{marginTop:16}}>
                <div style={{fontSize:12,color:"#888",marginBottom:8}}>Drainage levels (accepted patients)</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {["none","light","moderate","heavy"].map(d=>{
                    const cnt = patients.filter(p=>p.decision==="auto_accept"&&p.drainage===d).length;
                    return (
                      <div key={d} style={{padding:"4px 10px",borderRadius:20,fontSize:11,background:"#f0f0ef",color:"#555"}}>
                        {d}: {cnt}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

        ) : (
          /* ── TABLE TAB ── */
          <>
            {/* Filters */}
            <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap"}}>
              <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Search by name, ID, wound type, location..."
                style={{flex:2,minWidth:220,padding:"8px 12px",border:"1px solid rgba(0,0,0,0.15)",borderRadius:8,fontSize:14,background:"#fff",outline:"none"}}/>
              <select value={facFilter} onChange={e=>setFacFilter(e.target.value)}
                style={{flex:1,minWidth:140,padding:"8px 12px",border:"1px solid rgba(0,0,0,0.15)",borderRadius:8,fontSize:14,background:"#fff",outline:"none"}}>
                <option value="all">All facilities</option>
                {facilities.map(f=><option key={f} value={f}>{f}</option>)}
              </select>
              {(decFilter!=="all"||facFilter!=="all"||search)&&(
                <button onClick={()=>{setDecFilter("all");setFacFilter("all");setSearch("");}}
                  style={{padding:"8px 14px",borderRadius:8,border:"1px solid rgba(0,0,0,0.15)",background:"#fff",cursor:"pointer",color:"#666",fontSize:13}}>
                  Clear filters
                </button>
              )}
            </div>

            <div style={{fontSize:12,color:"#aaa",marginBottom:10}}>
              Showing {filtered.length} of {patients.length} patients
              {decFilter!=="all"&&` · ${ds(decFilter).label}`}
              {facFilter!=="all"&&` · ${facFilter}`}
              {search&&` · "${search}"`}
            </div>

            {/* Table */}
            <div style={{borderRadius:12,border:"0.5px solid rgba(0,0,0,0.08)",overflow:"hidden",background:"#fff",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"grid",gridTemplateColumns:"100px minmax(0,1fr) 100px 65px 65px 65px 80px 140px",padding:"10px 16px",gap:8,background:"#fafaf9",borderBottom:"0.5px solid rgba(0,0,0,0.08)",fontSize:11,fontWeight:600,color:"#999",textTransform:"uppercase",letterSpacing:0.4}}>
                {[["patient_id","Patient ID"],["name","Name"],["facility","Facility"],["length_cm","L (cm)"],["width_cm","W (cm)"],["depth_cm","D (cm)"],["drainage","Drainage"],["decision","Decision"]].map(([f,l])=>(
                  <div key={f} onClick={()=>toggleSort(f)} style={{cursor:"pointer",userSelect:"none"}}>{l}<Arrow f={f}/></div>
                ))}
              </div>

              {filtered.length===0?(
                <div style={{padding:40,textAlign:"center",fontSize:14,color:"#bbb"}}>No patients match your filters</div>
              ):filtered.map((p,i)=>{
                const s=ds(p.decision);
                const isSel=selected?.patient_id===p.patient_id;
                return (
                  <div key={p.patient_id} onClick={()=>setSelected(p)} style={{
                    display:"grid",gridTemplateColumns:"100px minmax(0,1fr) 100px 65px 65px 65px 80px 140px",
                    padding:"11px 16px",gap:8,cursor:"pointer",alignItems:"center",
                    borderBottom:i<filtered.length-1?"0.5px solid rgba(0,0,0,0.05)":"none",
                    borderLeft:`3px solid ${isSel?s.border:"transparent"}`,
                    background:isSel?s.bg:i%2===0?"#fff":"#fafaf9",
                    transition:"background .1s",
                  }}>
                    <span style={{fontSize:12,color:"#aaa",fontFamily:"monospace"}}>{p.patient_id}</span>
                    <div>
                      <div style={{fontSize:13,fontWeight:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.name}</div>
                      <div style={{display:"flex",gap:4,marginTop:2,flexWrap:"wrap"}}>
                        {p.is_new_admission&&<span style={{fontSize:10,padding:"1px 5px",borderRadius:10,background:"#e6f1fb",color:"#185fa5",border:"1px solid #b5d4f4"}}>New</span>}
                        {p.is_multi_wound&&<span style={{fontSize:10,padding:"1px 5px",borderRadius:10,background:"#faeeda",color:"#633806",border:"1px solid #ba7517"}}>Multi-wound</span>}
                        {p.data_conflict&&<span style={{fontSize:10,padding:"1px 5px",borderRadius:10,background:"#fcebeb",color:"#501313",border:"1px solid #a32d2d"}}>Conflict</span>}
                      </div>
                    </div>
                    <span style={{fontSize:12,color:"#888"}}>{p.facility?.replace("Facility ","Fac. ")}</span>
                    {["length_cm","width_cm","depth_cm"].map(f=>(
                      <span key={f} style={{fontSize:12,color:p[f]!=null?"#111":"#ba7517",fontVariantNumeric:"tabular-nums"}}>{p[f]??  "—"}</span>
                    ))}
                    <span style={{fontSize:12,color:p.drainage?"#111":"#ba7517"}}>{p.drainage||"—"}</span>
                    <Badge decision={p.decision} small/>
                  </div>
                );
              })}
            </div>
            <p style={{marginTop:10,fontSize:11,color:"#bbb"}}>Click any row to view wound details. Flagged patients can be re-analyzed with Claude AI.</p>
          </>
        )}
      </div>

      {selected&&<Drawer patient={selected} onClose={()=>setSelected(null)}/>}
    </div>
  );
}