-- Ensure the seven family-life sub-projects and six complete pathways each have a starter mission workbook.
with family(name,detail) as (values
('Éducation des 6 mois de grossesse','Étudier les besoins éducatifs, les questions récurrentes et les relais professionnels pour les six derniers mois de grossesse.'),
('Éducation de 0–3 ans','Étudier les besoins d’éveil, de développement, de routines et d’accompagnement parental du jeune enfant.'),
('Éducation de 3–7 ans','Étudier les besoins éducatifs, l’autonomie, les apprentissages précoces et le rôle des parents.'),
('Éducation de 8–14 ans','Étudier les besoins éducatifs, les changements liés à l’adolescence et l’accompagnement familial.'),
('Éducation de 15–22 ans','Étudier les besoins d’orientation, d’autonomie, de formation et de transition vers la vie adulte.'),
('Entente, Paix et Amour en couple','Étudier les besoins de communication, de gestion des conflits, de confiance et de construction du couple.'),
('Futurs mariés et jeunes mères','Étudier les besoins de préparation à la vie conjugale, de maternité et d’accompagnement des jeunes mères.')
)
insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id)
select 'Étude de cadrage — '||f.name,'SOUS-PROJET : '||f.name||E'\\nOBJECTIF : '||f.detail||E'\\nLIVRABLE : publics, besoins, âges, situations, ressources existantes, experts et partenaires à identifier ; conserver les sources et les limites des informations.','research','todo','high',(select created_by from public.work_items order by created_at limit 1),s.id
from family f join public.academy_subprojects s on s.title=f.name and s.project_id=(select id from public.academy_projects where project_key='family-life')
where not exists(select 1 from public.work_items w where w.subproject_id=s.id and w.title='Étude de cadrage — '||f.name);

insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id)
select 'Concevoir le parcours complet — '||s.title,
 'PROJET DE PARCOURS : '||s.title||E'\\nOBJECTIF : définir une progression intégrée à partir des domaines associés, un public cible, des prérequis, des résultats observables, des modules, des activités, des ressources et des évaluations.\\nLIVRABLE : une proposition de parcours cohérente, relue par les experts des domaines concernés.',
 'programs','todo','high',(select created_by from public.work_items order by created_at limit 1),s.id
from public.academy_subprojects s where s.is_pathway=true
and not exists(select 1 from public.work_items w where w.subproject_id=s.id and w.title='Concevoir le parcours complet — '||s.title);

-- Attach a workbook to the new starter missions, cloning the matching collaborative template columns.
with new_tasks as (
 select w.id,w.created_by,w.title,w.subproject_id,
 case when w.title like 'Concevoir le parcours complet — %' then 'Fiches de programmes à concevoir'
 else 'Segments, personas et canaux d’accès' end as source_book
 from public.work_items w
 where w.title like 'Étude de cadrage — %' or w.title like 'Concevoir le parcours complet — %'
), source_books as (
 select distinct on(name) id,name,template_key from public.workbooks where name in ('Fiches de programmes à concevoir','Segments, personas et canaux d’accès') order by name,created_at
), created_books as (
 insert into public.workbooks(work_item_space_id,name,description,template_key,created_by)
 select sp.id,case when t.title like 'Concevoir le parcours complet — %' then 'Cadrage du parcours — '||s.title else 'Classeur de recherche — '||coalesce(s.title,t.title) end,
 'Classeur de travail lié à la mission : '||t.title,coalesce(sb.template_key,'custom'),t.created_by
 from new_tasks t join public.work_item_spaces sp on sp.work_item_id=t.id
 left join public.academy_subprojects s on s.id=t.subproject_id
 left join source_books sb on sb.name=t.source_book
 where not exists(select 1 from public.workbooks b where b.work_item_space_id=sp.id)
 returning id,work_item_space_id
)
insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
from created_books b join public.work_item_spaces sp on sp.id=b.work_item_space_id
join public.work_items w on w.id=sp.work_item_id
join source_books sb on sb.name=case when w.title like 'Concevoir le parcours complet — %' then 'Fiches de programmes à concevoir' else 'Segments, personas et canaux d’accès' end
join public.workbook_columns c on c.workbook_id=sb.id;
