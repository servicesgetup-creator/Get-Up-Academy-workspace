import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Plus, Table2, Users, BookOpen, ExternalLink, Link2, Trash2, X, Save, Search, FileText, Download, Upload } from 'lucide-react'
import type { Workbook, WorkbookCell, WorkbookColumn, WorkbookRow, WorkbookSource } from './types'
import { addWorkbookColumn, addWorkbookRow, createWorkbook, saveCell } from './workbook-service'
import RecordDetailModal from './RecordDetailModal'
import ExcelJS from 'exceljs'
import {listWorkbookTemplates,saveWorkbookTemplate,createWorkbookFromTemplate,type SavedWorkbookTemplate} from './workbook-template-service'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'

type Props = { client: SupabaseClient; spaceId: string }
type RowSource = { label: string; url: string; source_type: string; note: string }

export default function WorkbooksTable({ client, spaceId }: Props) {
  const [workbooks,setWorkbooks]=useState<Workbook[]>([])
  const [activeId,setActiveId]=useState('')
  const [columns,setColumns]=useState<WorkbookColumn[]>([])
  const [rows,setRows]=useState<WorkbookRow[]>([])
  const [cells,setCells]=useState<WorkbookCell[]>([])
  const [sources,setSources]=useState<WorkbookSource[]>([])
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [newBook,setNewBook]=useState(false)
  const [bookName,setBookName]=useState('')
  const [template,setTemplate]=useState('people_directory')
  const [templates,setTemplates]=useState<SavedWorkbookTemplate[]>([])
  const [saveTemplateOpen,setSaveTemplateOpen]=useState(false)
  const [templateName,setTemplateName]=useState('')
  const [templateCategory,setTemplateCategory]=useState('custom')
  const [newColumn,setNewColumn]=useState(false)
  const [columnName,setColumnName]=useState('')
  const [columnType,setColumnType]=useState('text')
  const [rowQuery,setRowQuery]=useState('')
  const [selectedRow,setSelectedRow]=useState<WorkbookRow|null>(null)
  const [importing,setImporting]=useState(false)
  const [sourceRow,setSourceRow]=useState<WorkbookRow|null>(null)
  const [sourceForm,setSourceForm]=useState<RowSource>({label:'',url:'',source_type:'reference',note:''})

  const active = workbooks.find(book=>book.id===activeId)
  const cellMap = useMemo(()=>{
    const map = new Map<string,unknown>()
    cells.forEach(cell=>map.set(cell.row_id+'|'+cell.column_id,cell.value))
    return map
  },[cells])
  const visibleRows = useMemo(()=>rows.filter(row=>{
    if(!rowQuery.trim())return true
    const needle=rowQuery.toLowerCase()
    return columns.some(column=>displayCellText(cellMap.get(row.id+'|'+column.id)).toLowerCase().includes(needle))
  }),[rows,columns,cellMap,rowQuery])

  async function loadBooks() {
    setLoading(true);setError('')
    if(!navigator.onLine){const cached=await readCached<Workbook[]>('books:'+spaceId);if(cached){setWorkbooks(cached);setActiveId(current=>cached.some(book=>book.id===current)?current:(cached[0]?.id??''))}setLoading(false);return}
    const {data,error:loadError}=await client.from('workbooks').select('id,name,description,template_key,updated_at').eq('work_item_space_id',spaceId).order('sort_order').order('created_at')
    if(loadError){const cached=await readCached<Workbook[]>('books:'+spaceId);if(cached)setWorkbooks(cached);else setError(loadError.message);setLoading(false);return}
    const list=(data??[]) as Workbook[]
    await cacheRecords('books:'+spaceId,list)
    setWorkbooks(list)
    setActiveId(current=>list.some(book=>book.id===current)?current:(list[0]?.id??''))
    setLoading(false)
  }

  async function loadWorkbook(bookId:string) {
    if(!bookId)return
    setLoading(true);setError('')
    if(!navigator.onLine){const cached=await readCached<{columns:WorkbookColumn[];rows:WorkbookRow[];cells:WorkbookCell[];sources:WorkbookSource[]}>('workbook:'+bookId);if(cached){setColumns(cached.columns);setRows(cached.rows);setCells(cached.cells);setSources(cached.sources)}setLoading(false);return}
    const [colResult,rowResult]=await Promise.all([
      client.from('workbook_columns').select('*').eq('workbook_id',bookId).order('sort_order'),
      client.from('workbook_rows').select('id,row_order,updated_at').eq('workbook_id',bookId).order('row_order'),
    ])
    if(colResult.error||rowResult.error){setError(colResult.error?.message??rowResult.error?.message??'Chargement impossible');setLoading(false);return}
    const nextRows=(rowResult.data??[]) as WorkbookRow[]
    const nextColumns=(colResult.data??[]) as WorkbookColumn[]
    setColumns(nextColumns)
    setRows(nextRows)
    let nextCells:WorkbookCell[]=[]
    let nextSources:WorkbookSource[]=[]
    if(nextRows.length){
      const ids=nextRows.map(row=>row.id)
      const [cellResult,sourceResult]=await Promise.all([
        client.from('workbook_cells').select('*').in('row_id',ids),
        client.from('workbook_row_sources').select('*').in('row_id',ids).order('created_at',{ascending:false}),
      ])
      if(cellResult.error||sourceResult.error){setError(cellResult.error?.message??sourceResult.error?.message??'Chargement des données impossible')}
      nextCells=(cellResult.data??[]) as WorkbookCell[]
      nextSources=(sourceResult.data??[]) as WorkbookSource[]
      setCells(nextCells)
      setSources(nextSources)
    } else {setCells([]);setSources([])}
    await cacheRecords('workbook:'+bookId,{columns:nextColumns,rows:nextRows,cells:nextCells,sources:nextSources})
    setLoading(false)
  }

  useEffect(()=>{void loadBooks();void listWorkbookTemplates(client).then(setTemplates).catch(error=>setError(error instanceof Error?error.message:'Chargement des modèles impossible'));const refresh=()=>{void loadBooks();if(activeId)void loadWorkbook(activeId);void listWorkbookTemplates(client).then(setTemplates)};window.addEventListener('guw-pull',refresh);return()=>window.removeEventListener('guw-pull',refresh)},[spaceId])
  useEffect(()=>{if(activeId)void loadWorkbook(activeId);else{setColumns([]);setRows([]);setCells([]);setSources([])}},[activeId])

  async function makeWorkbook(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!bookName.trim())return
    setBusy(true);setError('')
    try{
      const id=template.startsWith('saved:')?await createWorkbookFromTemplate(client,spaceId,bookName.trim(),template.slice(6)):await createWorkbook(client,spaceId,bookName.trim(),template as 'custom'|'people_directory'|'research_register')
      setBookName('');setNewBook(false);const book={id,name:bookName.trim(),description:null,template_key:template};setWorkbooks(current=>[...current,book]);setActiveId(id);await cacheRecords('books:'+spaceId,[...workbooks,book]);if(navigator.onLine)await loadBooks()
    }catch(e){setError(e instanceof Error?e.message:'Création impossible')}
    setBusy(false)
  }

  async function renameWorkbook(){
    if(!active)return
    const name=window.prompt('Nouveau nom du classeur',active.name)?.trim()
    if(!name||name===active.name)return
    if(navigator.onLine){const {error:renameError}=await client.from('workbooks').update({name}).eq('id',active.id);if(renameError){setError(renameError.message);return}}
    else await queueMutation({table:'workbooks',operation:'update',values:{name},filters:{id:active.id},expectedUpdatedAt:active.updated_at})
    setWorkbooks(current=>current.map(book=>book.id===active.id?{...book,name}:book));
  }

  async function renameColumn(column:WorkbookColumn){
    const name=window.prompt('Nom de la colonne',column.name)?.trim()
    if(!name||name===column.name)return
    if(navigator.onLine){const {error:renameError}=await client.from('workbook_columns').update({name}).eq('id',column.id);if(renameError){setError(renameError.message);return}}
    else await queueMutation({table:'workbook_columns',operation:'update',values:{name},filters:{id:column.id},expectedUpdatedAt:column.updated_at})
    setColumns(current=>current.map(item=>item.id===column.id?{...item,name}:item))
  }

  async function makeColumn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!activeId||!columnName.trim())return
    setBusy(true)
    try{const added=await addWorkbookColumn(client,activeId,columnName.trim(),columnType);setColumnName('');setNewColumn(false);if(navigator.onLine)await loadWorkbook(activeId);else{const next=[...columns,added as WorkbookColumn];setColumns(next);await cacheRecords('workbook:'+activeId,{columns:next,rows,cells,sources})}}
    catch(e){setError(e instanceof Error?e.message:'Ajout impossible')}
    setBusy(false)
  }

  async function makeRow(){
    if(!activeId)return
    setBusy(true)
    try{const added=await addWorkbookRow(client,activeId,rows.length?Math.max(...rows.map(row=>row.row_order))+1:0);if(navigator.onLine)await loadWorkbook(activeId);else{const next=[...rows,added];setRows(next);await cacheRecords('workbook:'+activeId,{columns,rows:next,cells,sources})}}
    catch(e){setError(e instanceof Error?e.message:'Ajout impossible')}
    setBusy(false)
  }

  async function updateCell(rowId:string,columnId:string,value:string){
    try{
      await saveCell(client,rowId,columnId,value)
      const existing=cells.find(cell=>cell.row_id===rowId&&cell.column_id===columnId)
      const next=existing?cells.map(cell=>cell===existing?{...cell,value,updated_at:new Date().toISOString()}:cell):[...cells,{id:crypto.randomUUID(),row_id:rowId,column_id:columnId,value,updated_at:new Date().toISOString()}]
      setCells(next);await cacheRecords('workbook:'+activeId,{columns,rows,cells:next,sources})
    }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible')}
  }

  async function addSource(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!sourceRow||!sourceForm.label.trim())return
    setBusy(true)
    const {data:{session}}=await client.auth.getSession()
    const source={id:crypto.randomUUID(),row_id:sourceRow.id,label:sourceForm.label.trim(),url:sourceForm.url.trim()||null,source_type:sourceForm.source_type,note:sourceForm.note.trim()||null,created_by:session?.user.id,accessed_at:new Date().toISOString().slice(0,10)}
    if(navigator.onLine){const {error:insertError}=await client.from('workbook_row_sources').insert(source);if(insertError)setError(insertError.message)}
    else if(session?.user.id)await queueMutation({table:'workbook_row_sources',operation:'upsert',values:source})
    else setError('Une première connexion en ligne est nécessaire.')
    if(navigator.onLine||session?.user.id){const next=[...sources,source as WorkbookSource];setSources(next);await cacheRecords('workbook:'+activeId,{columns,rows,cells,sources:next});setSourceRow(null);setSourceForm({label:'',url:'',source_type:'reference',note:''})}
    setBusy(false)
  }

  async function deleteRow(row:WorkbookRow){
    if(!window.confirm('Supprimer cette ligne et ses sources ?'))return
    if(navigator.onLine){const {error:deleteError}=await client.from('workbook_rows').delete().eq('id',row.id);if(deleteError){setError(deleteError.message);return}}
    else await queueMutation({table:'workbook_rows',operation:'delete',filters:{id:row.id},expectedUpdatedAt:row.updated_at})
    const nextRows=rows.filter(item=>item.id!==row.id);const nextCells=cells.filter(item=>item.row_id!==row.id);const nextSources=sources.filter(item=>item.row_id!==row.id)
    setRows(nextRows);setCells(nextCells);setSources(nextSources);await cacheRecords('workbook:'+activeId,{columns,rows:nextRows,cells:nextCells,sources:nextSources})
  }

  async function exportWorkbook(){
    if(!active)return
    const workbook=new ExcelJS.Workbook()
    const sheet=workbook.addWorksheet(active.name.slice(0,31))
    sheet.addRow(columns.map(column=>column.name))
    rows.forEach(row=>sheet.addRow(columns.map(column=>displayValue(row.id,column))))
    const buffer=await workbook.xlsx.writeBuffer()
    const url=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
    const anchor=document.createElement('a');anchor.href=url;anchor.download=(active.name||'classeur')+'.xlsx';anchor.click();URL.revokeObjectURL(url)
  }

  async function importWorkbook(file:File){
    if(!active)return
    setImporting(true);setError('')
    try{
      const {data:{session}}=await client.auth.getSession()
      if(!session?.user.id)throw new Error('Connecte-toi en ligne avant de préparer un import hors connexion.')
      let matrix:string[][]=[]
      if(file.name.toLowerCase().endsWith('.csv'))matrix=parseCsv(await file.text())
      else{
        const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await file.arrayBuffer())
        const sheet=workbook.worksheets[0]
        if(sheet)sheet.eachRow({includeEmpty:false},row=>matrix.push((Array.isArray(row.values)?row.values.slice(1):[]).map((value:unknown)=>String(value??''))))
      }
      if(matrix.length<2)throw new Error('Le fichier doit contenir une ligne d’en-têtes et au moins une fiche.')
      const headers=matrix[0].map(value=>value.trim().toLowerCase())
      const mapped=columns.map(column=>headers.indexOf(column.name.trim().toLowerCase()))
      const valid=mapped.map((index,columnIndex)=>({index,column:columns[columnIndex]})).filter(item=>item.index>=0)
      if(!valid.length)throw new Error('Aucune colonne du fichier ne correspond aux colonnes de ce classeur.')
      const nextRows=[...rows]
      const nextCells=[...cells]
      for(let rowIndex=1;rowIndex<matrix.length;rowIndex++){
        const row=matrix[rowIndex]
        if(!row.some(value=>value.trim()))continue
        const now=new Date().toISOString()
        const rowId=crypto.randomUUID()
        const rowPayload={id:rowId,workbook_id:active.id,row_order:rows.length+rowIndex,created_by:session.user.id,created_at:now,updated_at:now}
        if(navigator.onLine){const {error:rowError}=await client.from('workbook_rows').insert(rowPayload);if(rowError)throw rowError}
        else await queueMutation({table:'workbook_rows',operation:'upsert',values:rowPayload})
        nextRows.push({id:rowId,row_order:rowPayload.row_order,updated_at:now})
        for(const item of valid){
          const value=row[item.index]??''
          if(!value)continue
          const cell={id:crypto.randomUUID(),row_id:rowId,column_id:item.column.id,value,updated_by:session.user.id,updated_at:now}
          if(navigator.onLine){const {error:cellError}=await client.from('workbook_cells').upsert(cell,{onConflict:'row_id,column_id'});if(cellError)throw cellError}
          else await queueMutation({table:'workbook_cells',operation:'upsert',values:cell,onConflict:'row_id,column_id'})
          nextCells.push(cell)
        }
      }
      if(navigator.onLine)await loadWorkbook(active.id)
      else{setRows(nextRows);setCells(nextCells);await cacheRecords('workbook:'+active.id,{columns,rows:nextRows,cells:nextCells,sources})}
    }catch(error){setError(error instanceof Error?error.message:'Import impossible')}
    setImporting(false)
  }

  function displayValue(rowId:string,col:WorkbookColumn){
    return displayCellText(cellMap.get(rowId+'|'+col.id))
  }

  return <section className="workbooks">
    <div className="workbooks-heading"><div><h2>Classeurs de travail</h2><p>Des tableaux structurés pour collecter, comparer et documenter les informations.</p></div><button className="primary" onClick={()=>setNewBook(true)}><Plus/>Nouveau classeur</button></div>
    {workbooks.length>0&&<div className="workbook-tabs">{workbooks.map(book=><button key={book.id} className={book.id===activeId?'selected':''} onClick={()=>setActiveId(book.id)}>{book.template_key==='people_directory'?<Users/>:book.template_key==='research_register'?<BookOpen/>:<Table2/>}{book.name}</button>)}</div>}
    {loading?<div className="workbook-empty">Chargement du classeur…</div>:!active?<div className="workbook-empty"><Table2/><b>Aucun classeur pour cette mission</b><span>Crée un tableau vide ou pars d'un modèle adapté à ta recherche.</span><button className="primary" onClick={()=>setNewBook(true)}><Plus/>Créer un classeur</button></div>:<>
      <div className="workbook-toolbar"><div><b>{active.name}</b><span>{rows.length} entrée(s) · {columns.length} colonne(s) · <button className="text-action" onClick={()=>void renameWorkbook()}>Renommer</button> · <button className="text-action" onClick={()=>{setTemplateName(active.name);setSaveTemplateOpen(true)}}>Enregistrer comme modèle</button></span></div><div className="workbook-actions"><button className="secondary" onClick={()=>void exportWorkbook()}><Download/>Exporter</button><label className="secondary import-label"><Upload/>Importer<input type="file" accept=".xlsx,.csv" disabled={importing} onChange={event=>{const file=event.target.files?.[0];if(file)void importWorkbook(file);event.target.value=''}}/></label><button className="secondary" onClick={()=>setNewColumn(true)}><Plus/>Colonne</button><button className="primary" onClick={()=>void makeRow()} disabled={busy}><Plus/>Ligne</button></div></div>
      {columns.length===0?<div className="workbook-empty">Ce classeur est vide. Ajoute les colonnes dont tu as besoin.</div>:<> <div className="sheet-search"><Search/><input value={rowQuery} onChange={e=>setRowQuery(e.target.value)} placeholder="Rechercher dans ce classeur…"/><span>{visibleRows.length} / {rows.length}</span></div><div className="sheet-scroll"><table className="sheet"><thead><tr><th className="row-number">#</th>{columns.map(col=><th key={col.id} style={{minWidth:col.width_px}}><button className="column-title" title="Double-cliquer pour renommer" onDoubleClick={()=>void renameColumn(col)}>{col.name}{col.is_required&&<i> *</i>}</button></th>)}<th className="source-head">Sources</th><th className="actions-head"></th></tr></thead><tbody>
        {visibleRows.map((row,index)=><tr key={row.id}><td className="row-number">{index+1}</td>{columns.map(col=><td key={col.id}>{col.data_type==='select'?<select aria-label={col.name+' ligne '+(index+1)} value={displayValue(row.id,col)} onBlur={event=>void updateCell(row.id,col.id,event.target.value)} onChange={event=>{const value=event.target.value;setCells(current=>{const old=current.find(cell=>cell.row_id===row.id&&cell.column_id===col.id);return old?current.map(cell=>cell===old?{...cell,value}:cell):[...current,{id:row.id+'-'+col.id,row_id:row.id,column_id:col.id,value}]})}}><option value="">Choisir…</option>{(col.options??[]).map(option=><option key={option} value={option}>{option}</option>)}</select>:col.data_type==='long_text'?<textarea aria-label={col.name+' ligne '+(index+1)} value={displayValue(row.id,col)} onBlur={event=>void updateCell(row.id,col.id,event.target.value)} onChange={event=>{const value=event.target.value;setCells(current=>{const old=current.find(cell=>cell.row_id===row.id&&cell.column_id===col.id);return old?current.map(cell=>cell===old?{...cell,value}:cell):[...current,{id:row.id+'-'+col.id,row_id:row.id,column_id:col.id,value}]})}} placeholder="Saisir…"/>:<input aria-label={col.name+' ligne '+(index+1)} type={col.data_type==='date'?'date':col.data_type==='number'?'number':col.data_type==='email'?'email':col.data_type==='url'?'url':'text'} value={displayValue(row.id,col)} onBlur={event=>void updateCell(row.id,col.id,event.target.value)} onChange={event=>{const value=event.target.value;setCells(current=>{const old=current.find(cell=>cell.row_id===row.id&&cell.column_id===col.id);return old?current.map(cell=>cell===old?{...cell,value}:cell):[...current,{id:row.id+'-'+col.id,row_id:row.id,column_id:col.id,value}]})}} placeholder="Saisir…"/>}</td>)}<td><button className="source-button" onClick={()=>setSourceRow(row)}><Link2/> {sources.filter(source=>source.row_id===row.id).length} source(s)</button></td><td className="row-actions"><button className="icon-button" title="Ouvrir la fiche" onClick={()=>setSelectedRow(row)}><FileText/></button><button className="icon-button" title="Supprimer la ligne" onClick={()=>void deleteRow(row)}><Trash2/></button></td></tr>)}
        {visibleRows.length===0&&<tr><td colSpan={columns.length+3} className="no-rows">Aucune entrée. Clique sur « Ajouter une ligne » pour commencer.</td></tr>}
      </tbody></table></div></>}
      <p className="sheet-hint">Les modifications d'une cellule sont enregistrées lorsque tu quittes le champ. Les sources restent attachées à chaque fiche.</p>
    </>}
    {error&&<div className="workbook-error" role="alert">{error}<button onClick={()=>setError('')}>Fermer</button></div>}
    {newBook&&<div className="overlay" onClick={()=>setNewBook(false)}><form className="dialog" onSubmit={makeWorkbook} onClick={e=>e.stopPropagation()}><div className="dialogtop"><h2>Nouveau classeur</h2><button type="button" onClick={()=>setNewBook(false)}><X/></button></div><label>Nom du classeur<input autoFocus value={bookName} onChange={e=>setBookName(e.target.value)} placeholder="Ex. Répertoire des artisans" required/></label><label>Modèle<select value={template} onChange={e=>setTemplate(e.target.value as typeof template)}><option value="people_directory">Répertoire de personnes</option><option value="research_register">Registre de recherche</option><option value="custom">Tableau vierge</option>{templates.map(saved=><option key={saved.id} value={'saved:'+saved.id}>Modèle : {saved.name}</option>)}</select></label><p className="dialog-note">Tu pourras ajouter, modifier et organiser les colonnes après la création.</p><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setNewBook(false)}>Annuler</button><button className="primary" disabled={busy}>{busy?'Création…':'Créer le classeur'}</button></div></form></div>}
    {saveTemplateOpen&&<div className="overlay" onClick={()=>setSaveTemplateOpen(false)}><form className="dialog" onSubmit={async event=>{event.preventDefault();setBusy(true);try{await saveWorkbookTemplate(client,templateName.trim(),templateCategory,columns);const updated=await listWorkbookTemplates(client);setTemplates(updated);setSaveTemplateOpen(false);setTemplateName('');setError('Modèle enregistré.')}catch(error){setError(error instanceof Error?error.message:'Enregistrement impossible')}setBusy(false)}} onClick={event=>event.stopPropagation()}><div className="dialogtop"><h2>Enregistrer comme modèle</h2><button type="button" onClick={()=>setSaveTemplateOpen(false)}><X/></button></div><label>Nom du modèle<input value={templateName} onChange={event=>setTemplateName(event.target.value)} required placeholder="Ex. Répertoire des experts"/></label><label>Catégorie<select value={templateCategory} onChange={event=>setTemplateCategory(event.target.value)}><option value="experts">Experts</option><option value="artisans">Artisans</option><option value="schools">Écoles</option><option value="organizations">Organisations</option><option value="knowledge_resources">Ressources pédagogiques</option><option value="custom">Autre</option></select></label><p className="dialog-note">Le modèle conserve les noms, types et options des colonnes. Les fiches et les commentaires ne sont pas copiés.</p><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setSaveTemplateOpen(false)}>Annuler</button><button className="primary" disabled={busy}>Enregistrer le modèle</button></div></form></div>}
    {newColumn&&<div className="overlay" onClick={()=>setNewColumn(false)}><form className="dialog" onSubmit={makeColumn} onClick={e=>e.stopPropagation()}><div className="dialogtop"><h2>Ajouter une colonne</h2><button type="button" onClick={()=>setNewColumn(false)}><X/></button></div><label>Nom de la colonne<input autoFocus value={columnName} onChange={e=>setColumnName(e.target.value)} placeholder="Ex. Année d'expérience" required/></label><label>Type de donnée<select value={columnType} onChange={e=>setColumnType(e.target.value)}><option value="text">Texte court</option><option value="long_text">Texte long</option><option value="url">Lien web</option><option value="email">E-mail</option><option value="phone">Téléphone</option><option value="number">Nombre</option><option value="date">Date</option><option value="select">Liste de choix</option></select></label><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setNewColumn(false)}>Annuler</button><button className="primary" disabled={busy}>Ajouter</button></div></form></div>}
    {selectedRow&&<RecordDetailModal client={client} rowId={selectedRow.id} columns={columns} values={Object.fromEntries(columns.map(column=>[column.column_key,displayValue(selectedRow.id,column)]))} sources={sources.filter(source=>source.row_id===selectedRow.id)} onClose={()=>setSelectedRow(null)}/>}
    {sourceRow&&<div className="overlay" onClick={()=>setSourceRow(null)}><div className="dialog source-dialog" onClick={e=>e.stopPropagation()}><div className="dialogtop"><h2>Sources de cette fiche</h2><button type="button" onClick={()=>setSourceRow(null)}><X/></button></div><div className="source-list">{sources.filter(source=>source.row_id===sourceRow.id).map(source=><div key={source.id}><b>{source.label}</b>{source.url&&<a href={source.url} target="_blank" rel="noreferrer">{source.url}<ExternalLink/></a>}{source.note&&<p>{source.note}</p>}</div>)}</div><form onSubmit={addSource}><label>Nom de la source<input value={sourceForm.label} onChange={e=>setSourceForm({...sourceForm,label:e.target.value})} required placeholder="Ex. Page Facebook officielle"/></label><label>Lien URL<input type="url" value={sourceForm.url} onChange={e=>setSourceForm({...sourceForm,url:e.target.value})} placeholder="https://…"/></label><label>Type<select value={sourceForm.source_type} onChange={e=>setSourceForm({...sourceForm,source_type:e.target.value})}><option value="reference">Référence</option><option value="primary">Source primaire</option><option value="social_profile">Profil social</option><option value="website">Site web</option><option value="directory">Annuaire</option><option value="other">Autre</option></select></label><label>Note<textarea value={sourceForm.note} onChange={e=>setSourceForm({...sourceForm,note:e.target.value})} placeholder="Ce que cette source confirme…"/></label><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setSourceRow(null)}>Fermer</button><button className="primary" disabled={busy}><Save/>Enregistrer la source</button></div></form></div></div>}
  </section>
}

function displayCellText(value:unknown):string {
  if(value===null||value===undefined)return ''
  if(typeof value==='object')return JSON.stringify(value)
  return String(value)
}

function parseCsv(text:string):string[][]{
 const clean=text.replace(/^\\uFEFF/,'')
 const firstLine=clean.split(/\\r?\\n/,1)[0]??''
 const candidates=[',',';','\\t']
 const delimiter=candidates.sort((a,b)=>firstLine.split(b).length-firstLine.split(a).length)[0]
 const rows:string[][]=[];let row:string[]=[];let cell='';let quoted=false
 for(let i=0;i<clean.length;i++){
  const char=clean[i]
  if(char==='"'&&quoted&&clean[i+1]==='"'){cell+='"';i++}
  else if(char==='"')quoted=!quoted
  else if(char===delimiter&&!quoted){row.push(cell);cell=''}
  else if((char==='\\n'||char==='\\r')&&!quoted){if(char==='\\r'&&clean[i+1]==='\\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=char
 }
 if(cell.length||row.length){row.push(cell);rows.push(row)}
 return rows
}
