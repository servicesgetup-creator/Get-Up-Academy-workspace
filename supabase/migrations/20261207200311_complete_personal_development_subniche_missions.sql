-- Nine distinct personal-development sub-niches, each with its own research, library,
-- expert recruitment, partnership, educational-program and communication missions.
with dp(name,detail) as (values
('Confiance en soi et estime de soi','S’affirmer, prendre la parole et saisir des opportunités sans se dévaloriser.'),
('Prise de parole en public et communication','Structurer ses idées et parler avec assurance devant un groupe, un jury ou un client.'),
('Gestion du stress, de l’anxiété et de l’épuisement','Mieux gérer la charge, les limites et le rythme de vie ; orienter les situations sévères vers un professionnel compétent.'),
('Leadership et management','Diriger une équipe, déléguer, gérer les conflits et obtenir des résultats.'),
('Productivité, gestion du temps et discipline','Réduire la procrastination, prioriser et terminer les projets.'),
('Orientation et reconversion professionnelle','Clarifier un projet professionnel, valoriser ses compétences et préparer sa transition.'),
('Intelligence émotionnelle et relations familiales/sociales','Gérer ses réactions, poser des limites et entretenir des relations plus saines.'),
('Relation à l’argent et discipline financière personnelle','Organiser son budget, épargner et réduire les dettes ; distinguer ce sujet de la comptabilité d’entreprise.'),
('Passage à l’action et lancement de projet','Transformer une idée en projet concret et obtenir ses premiers clients ou résultats.')
), kinds(module_key,title_prefix,goal) as (values
('library','Créer et documenter la bibliothèque de connaissances — ','Identifier des ressources de référence, des ouvrages, des guides, des outils et des contenus vérifiables ; vérifier l’auteur, les preuves, l’actualité, l’accessibilité, les droits et l’adaptation au public.'),
('partnerships','Identifier, vérifier et recruter des experts — ','Identifier des spécialistes qualifiés, vérifier leurs expériences et références, évaluer leur capacité pédagogique et documenter les prises de contact, disponibilités et conditions de collaboration.'),
('partnerships','Identifier et développer des partenariats — ','Identifier les associations, institutions, organisations, entreprises et réseaux pertinents ; vérifier les interlocuteurs et consigner les propositions, réponses, conditions et prochaines étapes.'),
('programs','Concevoir un programme éducatif orienté résultat — ','Définir les résultats observables, compétences, prérequis, modules, leçons, activités, évaluations et projet final ; prévoir une revue par un expert et un test auprès d’apprenants.'),
('communication','Communication — podcasts et interviews — ','Identifier les sujets de podcasts et d’interviews avec des experts, les angles, les questions, les publics, les formats et les déclinaisons par canal.')
), created as (
 insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id)
 select k.title_prefix||dp.name,'SOUS-NICHE : '||dp.name||E'\\nOBJECTIF : '||dp.detail||E'\\nMISSION : '||k.goal||E'\\nEXIGENCES : sources vérifiables, date de consultation, responsable, statut de vérification, notes et prochaine action. Distinguer les faits, déclarations, hypothèses et informations à vérifier. Adapter les ressources et formats au contexte africain, aux langues, aux appareils et aux contraintes de connexion.',
 k.module_key,'todo','normal',base.created_by,s.id
 from dp cross join kinds k join public.academy_subprojects s on s.subproject_key='personal-development'
 cross join lateral(select created_by from public.work_items order by created_at limit 1) base
 where not exists(select 1 from public.work_items w where w.subproject_id=s.id and w.title=k.title_prefix||dp.name)
 returning id,title,module_key,created_by
), new_books as (
 insert into public.workbooks(work_item_space_id,name,description,template_key,created_by)
 select sp.id,
 case when w.module_key='library' then 'Fiches de ressources à documenter — '||split_part(w.title,' — ',2)
 when w.title like 'Identifier, vérifier et recruter des experts — %' then 'Répertoire des experts à qualifier — '||split_part(w.title,' — ',2)
 when w.title like 'Identifier et développer des partenariats — %' then 'Répertoire des partenariats à développer — '||split_part(w.title,' — ',2)
 when w.module_key='programs' then 'Fiches de programmes à concevoir — '||split_part(w.title,' — ',2)
 else 'Sujets de podcasts et interviews multi-canaux — '||split_part(w.title,' — ',2) end,
 'Classeur de mission : '||w.title,'custom',w.created_by
 from created w join public.work_item_spaces sp on sp.work_item_id=w.id
 returning id,work_item_space_id
)
insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
from new_books b join public.work_item_spaces sp on sp.id=b.work_item_space_id
join public.work_items w on w.id=sp.work_item_id
join public.workbooks template on template.name=case
 when w.module_key='library' then 'Fiches de ressources à documenter'
 when w.title like 'Identifier, vérifier et recruter des experts — %' then 'Répertoire des experts à qualifier'
 when w.title like 'Identifier et développer des partenariats — %' then 'Répertoire des partenariats à développer'
 when w.module_key='programs' then 'Fiches de programmes à concevoir'
 else 'Sujets de podcasts et interviews multi-canaux' end
join public.workbook_columns c on c.workbook_id=template.id;
