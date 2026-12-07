import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import LoginPage from './LoginPage'
import WorkItemsPage from './features/work-items/WorkItemsPage'
import EvolutionPage from './features/evolution/EvolutionPage'
import ReportsPage from './features/reports/ReportsPage'
import ProjectsPage from './features/projects/ProjectsPage'
import SyncStatus from './components/SyncStatus'
import { configureSync } from './lib/sync-engine'
import { LayoutDashboard,Search,Library,GraduationCap,MessageSquare,Handshake,FolderKanban,ShieldCheck,FileText,LogOut,Menu,X,ArrowUpRight,GitBranch,FolderTree } from 'lucide-react'
if(supabase)configureSync(supabase)
const spaces=[
 ['projects','Projets',FolderTree,'Les cinq projets de l’Académie, leurs sous-projets et missions'],
 ['research','Recherche et études',Search,'Études de marché, besoins, concurrence et rapports'],
 ['library','Bibliothèque de connaissances',Library,'Livres, auteurs, ressources et références vérifiées'],
 ['programs','Programmes éducatifs',GraduationCap,'Parcours, modules, leçons et évaluations'],
 ['communication','Communication',MessageSquare,'Idées, scripts et calendrier éditorial'],
 ['partnerships','Partenariats et experts',Handshake,'Experts, formateurs et organisations'],
 ['operations','Opérations',FolderKanban,'Missions, tâches et échéances'],
 ['quality','Tests et qualité',ShieldCheck,'Retours, anomalies et contrôles'],
 ['decisions','Rapports et décisions',FileText,'Indicateurs, bilans et décisions'],
 ['evolution','Plans et évolution',GitBranch,'Feuille de route, timeline, carte mentale et indicateurs'],
 ['reports','Rapports',FileText,'Fiches récapitulatives et synthèses des missions et classeurs']
] as const
export default function App(){
 const [user,setUser]=useState<string|null>(null),[authReady,setAuthReady]=useState(false),[role,setRole]=useState(''),[member,setMember]=useState<boolean|null>(null),[error,setError]=useState(''),[section,setSection]=useState('overview'),[mobile,setMobile]=useState(false)
 useEffect(()=>{if(!supabase){setAuthReady(true);return}let mounted=true;supabase.auth.getSession().then(({data})=>{if(!mounted)return;setUser(data.session?.user.email??null);setAuthReady(true)});const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(!mounted)return;setUser(session?.user.email??null);if(!session){setMember(null);setRole('')}});return()=>{mounted=false;subscription.unsubscribe()}},[])
 useEffect(()=>{if(!supabase||!user)return;let cancelled=false;async function loadMembership(){const client=supabase;if(!client)return;const {data:{session}}=await client.auth.getSession();const authUser=session?.user;if(!authUser||cancelled)return;const {data,error:membershipError}=await client.from('workspace_members').select('role,is_active').eq('user_id',authUser.id).maybeSingle();if(cancelled)return;if(membershipError){if(!navigator.onLine&&localStorage.getItem('guw-member-active')==='true'){setMember(true);setRole(localStorage.getItem('guw-member-role')??'member');return}setError(membershipError.message);setMember(false);return}setMember(!!data?.is_active);setRole(data?.role??'');localStorage.setItem('guw-member-active',String(!!data?.is_active));localStorage.setItem('guw-member-role',data?.role??'member')}void loadMembership();return()=>{cancelled=true}},[user])
 async function logout(){const client=supabase;if(!client)return;const {error:logoutError}=await client.auth.signOut();if(logoutError)setError(logoutError.message)}
 if(!authReady)return <div className="center"><div className="logo">GU</div><p>Chargement de votre espace…</p></div>
 if(!supabase||!user)return <LoginPage/>
 if(member===null)return <div className="center"><div className="logo">GU</div><p>Vérification de votre espace…</p></div>
 if(member===false)return <div className="center"><h1>Votre compte n'est pas encore associé au workspace.</h1><p>Actualisez la page. Si le problème persiste, contactez l'administrateur.</p><button className="primary" onClick={()=>window.location.reload()}>Actualiser</button><button className="secondary" onClick={()=>void logout()}>Se déconnecter</button></div>
 const current=spaces.find(s=>s[0]===section)
 return <div className="layout">
  {mobile&&<button className="scrim" onClick={()=>setMobile(false)} aria-label="Fermer"/>}
  <aside className={mobile?'sidebar open':'sidebar'}><div className="brand"><div className="logo small">GU</div><div><b>Get-Up</b><small>WORKSPACE</small></div><button className="close" onClick={()=>setMobile(false)}><X/></button></div><div className="workspace"><b>Get-Up Academy</b><small>Espace collaboratif</small></div>
   <nav><p>ESPACE DE TRAVAIL</p><button className={section==='overview'?'active':''} onClick={()=>{setSection('overview');setMobile(false)}}><LayoutDashboard/>Vue générale</button><p>PROJETS</p><button className={section==='projects'?'active':''} onClick={()=>{setSection('projects');setMobile(false)}}><FolderTree/>Projets</button><p>CONNAISSANCES</p>{spaces.slice(1,4).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}<p>DÉVELOPPEMENT</p>{spaces.slice(4,6).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}<p>PILOTAGE</p>{spaces.slice(6).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}</nav>
   <div className="sidefoot"><span>Ensemble, construisons le savoir.</span><button onClick={()=>void logout()}><LogOut/>Se déconnecter</button></div>
  </aside>
  <main><header><button className="hamb" onClick={()=>setMobile(true)}><Menu/></button><div className="breadcrumb">Get-Up Academy <span>/</span> {current?.[1]??'Vue générale'}</div><div className="header-right"><SyncStatus/><div className="identity"><b>{user.split('@')[0]}</b><small>{role==='admin'?'Administrateur':'Collaborateur'}</small></div></div></header>
   <section className="content">{section==='projects'?<ProjectsPage client={supabase}/>:section==='overview'?<div className="overview-page"><div className="heading"><div><small className="eyebrow">TABLEAU DE BORD</small><h1>Bonjour et bienvenue.</h1><p>Un espace pour faire avancer les recherches et construire concrètement Get-Up Academy.</p></div></div><div className="section-title"><h2>Les espaces de travail</h2><p>Chaque espace regroupe ses missions et ses outils métier.</p></div><div className="spaces">{spaces.map(([key,name,Icon,description],index)=><button className="space" key={key} onClick={()=>setSection(key)}><span className={'space-icon c'+(index%3)}><Icon/></span><span><b>{name}</b><small>{description}</small></span><ArrowUpRight/></button>)}</div><div className="overview-work"><WorkItemsPage client={supabase}/></div></div>:section==='evolution'?<EvolutionPage client={supabase}/>:section==='reports'?<ReportsPage client={supabase}/>:<WorkItemsPage client={supabase} moduleKey={section} moduleName={current?.[1]}/>}</section>
   <footer>GET-UP WORKSPACE <i>•</i> Un espace pour apprendre, structurer et construire.</footer>
  </main>{error&&<button className="toast" onClick={()=>setError('')}>{error} ×</button>}
 </div>
}
