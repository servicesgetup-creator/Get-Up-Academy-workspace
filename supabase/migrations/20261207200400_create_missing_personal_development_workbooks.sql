-- Ensure every personal-development mission has its own workbook.
-- Work item spaces are created by an AFTER INSERT trigger; this migration runs
-- separately so those spaces are visible before creating the related workbooks.
with missing as (
 select w.id,w.title,w.module_key,w.created_by,sp.id as space_id
 from public.work_items w join public.work_item_spaces sp on sp.work_item_id=w.id
 where w.subproject_id=(select id from public.academy_subprojects where subproject_key='personal-development')
 and not exists(select 1 from public.workbooks b where b.work_item_space_id=sp.id)
), created_books as (
 insert into public.workbooks(work_item_space_id,name,description,template_key,created_by)
 select m.space_id,
 case
 when m.module_key='library' then 'Fiches de ressources à documenter — '||split_part(m.title,' — ',2)
 when m.title like 'Identifier, vérifier et recruter des experts — %' then 'Répertoire des experts à qualifier — '||split_part(m.title,' — ',2)
 when m.title like 'Identifier et développer des partenariats — %' then 'Répertoire des partenariats à développer — '||split_part(m.title,' — ',2)
 when m.module_key='programs' then 'Fiches de programmes à concevoir — '||split_part(m.title,' — ',2)
 else 'Sujets de podcasts et interviews multi-canaux — '||split_part(m.title,' — ',2)
 end,
 'Classeur de mission : '||m.title,'custom',m.created_by
 from missing m
 returning id,work_item_space_id
), template_books as (
 select distinct on(name) id,name from public.workbooks
 where name in ('Fiches de ressources à documenter','Répertoire des experts à qualifier','Répertoire des partenariats à développer','Fiches de programmes à concevoir','Sujets de podcasts et interviews multi-canaux')
 order by name,created_at,id
)
insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
from created_books b
join public.work_item_spaces sp on sp.id=b.work_item_space_id
join public.work_items w on w.id=sp.work_item_id
join template_books template on template.name=case
 when w.module_key='library' then 'Fiches de ressources à documenter'
 when w.title like 'Identifier, vérifier et recruter des experts — %' then 'Répertoire des experts à qualifier'
 when w.title like 'Identifier et développer des partenariats — %' then 'Répertoire des partenariats à développer'
 when w.module_key='programs' then 'Fiches de programmes à concevoir'
 else 'Sujets de podcasts et interviews multi-canaux' end
join public.workbook_columns c on c.workbook_id=template.id;
