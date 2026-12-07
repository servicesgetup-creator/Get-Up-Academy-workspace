-- Add starter research missions for domains without an existing niche-level task.
with additions(subproject_key,title,description) as (values
('sciences','Étude de cadrage — Sciences','Étudier les publics et besoins en sciences : mathématiques, physique-chimie, SVT, raisonnement, travaux pratiques et préparation aux examens. Distinguer les niveaux et les usages scolaires, universitaires et professionnels.'),
('technologies','Étude de cadrage — Technologies','Étudier les besoins en compétences technologiques : culture numérique, outils informatiques, bureautique, programmation et usages technologiques utiles aux métiers. Distinguer les niveaux et les équipements disponibles.'),
('pure-spirituality','Étude de cadrage — Spiritualité pure','Étudier les attentes et les besoins liés à la spiritualité, aux pratiques de réflexion et à la recherche de sens. Définir clairement le périmètre éducatif, les traditions concernées, les publics et les limites de l’accompagnement.'),
('couple-harmony','Étude et cadrage de la sous-niche — Relations amoureuses et vie de couple','Étudier les besoins liés au choix du partenaire, à la communication, aux conflits, à la jalousie, à l’engagement et à la reconstruction relationnelle. Prévoir une orientation vers des professionnels qualifiés lorsque la situation relève de violences ou de détresse psychologique.')
)
insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id)
select a.title,a.description,'research','todo','high',(select created_by from public.work_items order by created_at limit 1),s.id
from additions a join public.academy_subprojects s on s.subproject_key=a.subproject_key
where not exists(select 1 from public.work_items w where w.subproject_id=s.id and w.title=a.title);

insert into public.workbooks(work_item_space_id,name,description,template_key,created_by)
select sp.id,'Étude de cadrage — '||w.title,'Classeur de collecte et de synthèse pour : '||w.title,'research_register',w.created_by
from public.work_items w join public.work_item_spaces sp on sp.work_item_id=w.id
where w.title in ('Étude de cadrage — Sciences','Étude de cadrage — Technologies','Étude de cadrage — Spiritualité pure','Étude et cadrage de la sous-niche — Relations amoureuses et vie de couple')
and not exists(select 1 from public.workbooks b where b.work_item_space_id=sp.id);
insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select target.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
from public.workbooks target
join public.work_item_spaces sp on sp.id=target.work_item_space_id
join public.work_items w on w.id=sp.work_item_id
cross join (select id from public.workbooks where name='Segments, personas et canaux d’accès' order by created_at limit 1) template
join public.workbook_columns c on c.workbook_id=template.id
where w.title in ('Étude de cadrage — Sciences','Étude de cadrage — Technologies','Étude de cadrage — Spiritualité pure','Étude et cadrage de la sous-niche — Relations amoureuses et vie de couple')
and not exists(select 1 from public.workbook_columns existing where existing.workbook_id=target.id);
