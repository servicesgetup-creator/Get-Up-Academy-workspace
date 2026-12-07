-- Organise the five public Academy spaces into projects and sub-projects.
create table public.academy_projects (
 id uuid primary key default gen_random_uuid(),
 project_key text not null unique,
 title text not null,
 description text not null default '',
 icon_name text not null default 'folder',
 sort_order integer not null unique,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.academy_subprojects (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.academy_projects(id) on delete cascade,
 subproject_key text not null unique,
 code text not null,
 title text not null,
 description text not null default '',
 icon_name text not null default 'folder',
 sort_order integer not null,
 source_niches text[] not null default '{}',
 is_pathway boolean not null default false,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(project_id,sort_order),
 unique(id,project_id)
);
alter table public.work_items add column subproject_id uuid references public.academy_subprojects(id) on delete set null;
create index work_items_subproject_idx on public.work_items(subproject_id);
create index academy_subprojects_project_idx on public.academy_subprojects(project_id,sort_order);
create table public.academy_subproject_links (
 id uuid primary key default gen_random_uuid(),
 pathway_subproject_id uuid not null references public.academy_subprojects(id) on delete cascade,
 source_subproject_id uuid not null references public.academy_subprojects(id) on delete cascade,
 relationship_note text,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 check(pathway_subproject_id<>source_subproject_id),
 unique(pathway_subproject_id,source_subproject_id)
);
create index academy_subproject_links_pathway_idx on public.academy_subproject_links(pathway_subproject_id,sort_order);
create index academy_subproject_links_source_idx on public.academy_subproject_links(source_subproject_id);
alter table public.academy_projects enable row level security;
alter table public.academy_subprojects enable row level security;
alter table public.academy_subproject_links enable row level security;
grant select,insert,update,delete on public.academy_projects,public.academy_subprojects,public.academy_subproject_links to authenticated;
create policy academy_projects_member_select on public.academy_projects for select to authenticated using(private.is_workspace_member());
create policy academy_projects_member_insert on public.academy_projects for insert to authenticated with check(private.is_workspace_member());
create policy academy_projects_member_update on public.academy_projects for update to authenticated using(private.is_workspace_member()) with check(private.is_workspace_member());
create policy academy_projects_member_delete on public.academy_projects for delete to authenticated using(private.is_workspace_member());
create policy academy_subprojects_member_select on public.academy_subprojects for select to authenticated using(private.is_workspace_member());
create policy academy_subprojects_member_insert on public.academy_subprojects for insert to authenticated with check(private.is_workspace_member());
create policy academy_subprojects_member_update on public.academy_subprojects for update to authenticated using(private.is_workspace_member()) with check(private.is_workspace_member());
create policy academy_subprojects_member_delete on public.academy_subprojects for delete to authenticated using(private.is_workspace_member());
create policy academy_subproject_links_member_select on public.academy_subproject_links for select to authenticated using(private.is_workspace_member());
create policy academy_subproject_links_member_insert on public.academy_subproject_links for insert to authenticated with check(private.is_workspace_member());
create policy academy_subproject_links_member_update on public.academy_subproject_links for update to authenticated using(private.is_workspace_member()) with check(private.is_workspace_member());
create policy academy_subproject_links_member_delete on public.academy_subproject_links for delete to authenticated using(private.is_workspace_member());

insert into public.academy_projects(project_key,title,description,icon_name,sort_order) values
('practical-skills','Compétences pratiques','Métiers, savoir-faire, production, services et activités génératrices de revenus.','wrench',1),
('personal-transformation','Transformation personnelle','Compétences personnelles, comportementales, relationnelles et bien-être.','sparkles',2),
('studies','Études','Appui scolaire, apprentissages fondamentaux, langues, sciences et technologies.','graduation-cap',3),
('family-life','Vie de couple et enfants','Accompagnement éducatif de la grossesse à l’entrée dans la vie adulte, et vie de couple.','heart-handshake',4),
('complete-pathways','Parcours complets','Parcours transversaux combinant plusieurs domaines compatibles des quatre autres projets.','route',5);

insert into public.academy_subprojects(project_id,subproject_key,code,title,description,icon_name,sort_order,source_niches,is_pathway)
select p.id,v.subproject_key,v.code,v.title,v.description,v.icon_name,v.sort_order,v.source_niches,v.is_pathway
from (values
('practical-skills','food-processing','A','Transformation alimentaire','Cuisine, transformation et conservation de produits alimentaires locaux.','utensils',1,array['Pâtisserie et cuisine spécialisée','Jus, yaourts et glaces','Produits alimentaires locaux']::text[],false),
('practical-skills','online-business','B','Business en ligne','Activités numériques, commerce en ligne et création de revenus sur internet.','laptop',2,array['Création de contenu','Crypto-monnaies','E-commerce','Import-export','Produits digitaux','Trading']::text[],false),
('practical-skills','professional-expertise','C','Expertise professionnelle','Expertises et services spécialisés destinés aux organisations et professionnels.','briefcase-business',3,array['Gestion de projet','Juridique']::text[],false),
('practical-skills','crafts','D','Artisanat','Fabrication, métiers manuels, création et production artisanale.','hammer',4,array['Bijouterie','Cordonnerie et maroquinerie','Couture et stylisme','Menuiserie et ébénisterie','Savonnerie semi-industrielle']::text[],false),
('practical-skills','technical-trades','E','Métiers techniques','Installation, maintenance, réparation et métiers techniques spécialisés.','settings',5,array['Carrelage, peinture et finitions','Électricité bâtiment','Froid et climatisation','Installation solaire','Plomberie','Réparation de téléphones/électronique','Soudure et métallerie']::text[],false),
('practical-skills','poultry','F','Aviculture','Élevage avicole, conduite, santé, alimentation et commercialisation.','bird',6,array['Dindon','Pintade améliorée','Poule pondeuse','Poulet de chair']::text[],false),
('practical-skills','fish-farming','G','Pisciculture','Élevage de poissons, conduite des bassins, alimentation et débouchés.','fish',7,array['Élevage de poisson']::text[],false),
('practical-skills','agriculture-market-gardening','H','Agriculture et maraîchage','Cultures vivrières, maraîchères et commerciales, production et valorisation.','sprout',8,array['Gingembre','Oignon','Piment','Pomme de terre','Sésame','Tomate']::text[],false),
('practical-skills','finance-accounting','I','Finance et comptabilité','Gestion financière, comptabilité, fiscalité, trésorerie et pilotage.','calculator',9,array['Comptabilité et contrôle','Finance et comptabilité']::text[],false),
('personal-transformation','sales','A','Vente','Prospection, négociation, relation client et conclusion des ventes.','handshake',1,array['Vente']::text[],false),
('personal-transformation','marketing','B','Marketing','Positionnement, stratégie marketing, acquisition et communication commerciale.','megaphone',2,array['Marketing']::text[],false),
('personal-transformation','personal-development','C','Développement personnel','Sous-niches de développement personnel suivies par missions et classeurs dédiés.','brain',3,array['Développement personnel']::text[],false),
('personal-transformation','fitness-weight-loss','D','Remise en forme et perte de poids','Condition physique, habitudes de vie et accompagnement non médical.','activity',4,array['Perte de poids','Remise en forme']::text[],false),
('personal-transformation','beauty-aesthetics','E','Beauté et Esthétique','Cheveux, ongles, esthétique et image personnelle.','scissors',5,array['Cheveux','Esthétique','Ongles','Style et image personnelle']::text[],false),
('personal-transformation','skincare','F','Soins de peau','Connaissance de la peau, routines adaptées et orientation vers les professionnels qualifiés.','droplets',6,array['Soin de la peau']::text[],false),
('personal-transformation','pure-spirituality','G','Spiritualité pure','Spiritualité, pratiques de réflexion et approfondissement intérieur.','sun',7,'{}'::text[],false),
('studies','primary-support','A','Appui primaire','Lecture, écriture, calcul, devoirs et consolidation des bases.','book-open',1,array['Appui scolaire primaire']::text[],false),
('studies','secondary-support','B','Appui secondaire','Accompagnement du collège et lycée, examens et méthodes de travail.','school',2,array['Appui scolaire secondaire']::text[],false),
('studies','university-support','C','Appui universitaire','Méthodologie universitaire, filières, travaux et réussite académique.','university',3,array['Appui universitaire']::text[],false),
('studies','literacy','D','Alphabétisation','Lecture, écriture et calcul fonctionnels pour jeunes et adultes.','languages',4,array['Alphabétisation']::text[],false),
('studies','english','E','Anglais','Apprentissage de l’anglais général, scolaire et professionnel.','languages',5,array['Anglais']::text[],false),
('studies','chinese','F','Chinois','Mandarin, communication et chinois appliqué aux études et au commerce.','languages',6,array['Chinois']::text[],false),
('studies','sciences','G','Sciences','Sciences fondamentales, raisonnement et apprentissages scientifiques.','atom',7,'{}'::text[],false),
('studies','technologies','H','Technologies','Compétences numériques, outils technologiques et initiation technique.','cpu',8,'{}'::text[],false),
('family-life','pregnancy-education','A','Éducation des 6 mois de grossesse','Préparation éducative et accompagnement de la grossesse sur les six derniers mois.','baby',1,'{}'::text[],false),
('family-life','early-childhood-0-3','B','Éducation de 0–3 ans','Développement du jeune enfant, éveil, routines et accompagnement parental.','baby',2,array['Éducation des plus jeunes']::text[],false),
('family-life','early-childhood-3-7','C','Éducation de 3–7 ans','Développement, apprentissages précoces, autonomie et accompagnement familial.','blocks',3,array['Éducation des enfants']::text[],false),
('family-life','children-8-14','D','Éducation de 8–14 ans','Éducation, adolescence précoce, apprentissages et accompagnement des parents.','users',4,array['Éducation des adolescents']::text[],false),
('family-life','youth-15-22','E','Éducation de 15–22 ans','Adolescence, orientation, autonomie et transition vers la vie adulte.','users',5,'{}'::text[],false),
('family-life','couple-harmony','F','Entente, Paix et Amour en couple','Communication, relation, gestion des conflits et construction du couple.','heart',6,array['Relations amoureuses et vie de couple']::text[],false),
('family-life','future-spouses-young-mothers','G','Futurs mariés et jeunes mères','Préparation à la vie conjugale, maternité et accompagnement des jeunes mères.','heart-handshake',7,'{}'::text[],false),
('complete-pathways','inter-skills','A','Parcours inter compétences','Parcours combinant plusieurs compétences pratiques complémentaires.','route',1,'{}'::text[],true),
('complete-pathways','inter-studies','B','Parcours inter études','Parcours associant plusieurs disciplines, niveaux et méthodes d’apprentissage.','route',2,'{}'::text[],true),
('complete-pathways','inter-personal','C','Parcours inter transformation personnelle','Parcours associant plusieurs dimensions de transformation personnelle.','route',3,'{}'::text[],true),
('complete-pathways','inter-family','D','Parcours inter éducation de couple','Parcours combinant vie de couple, parentalité et étapes éducatives.','route',4,'{}'::text[],true),
('complete-pathways','skills-studies','E','Parcours entre compétences et études','Parcours reliant savoirs académiques et mise en pratique professionnelle.','route',5,'{}'::text[],true),
('complete-pathways','skills-personal','F','Parcours entre compétences et transformation personnelle','Parcours reliant métier, posture personnelle, vente et évolution individuelle.','route',6,'{}'::text[],true)
) as v(project_key,subproject_key,code,title,description,icon_name,sort_order,source_niches,is_pathway)
join public.academy_projects p on p.project_key=v.project_key;

-- Link existing missions by the niche explicitly recorded in their collaborative guide description.
update public.work_items w set subproject_id=s.id
from public.academy_subprojects s
where w.subproject_id is null
and exists(select 1 from unnest(s.source_niches) n where lower(trim(n))=lower(trim(substring(w.description from '(?im)^NICHE\\s*:\\s*([^\\r\\n]+)'))));
update public.work_items w set subproject_id=s.id
from public.academy_subprojects s
where w.subproject_id is null and s.subproject_key='crafts' and w.title ilike '%artisant%';

insert into public.academy_subproject_links(pathway_subproject_id,source_subproject_id,relationship_note,sort_order)
select path.id,src.id,v.note,v.sort_order
from (values
('inter-skills','food-processing','Transformation et commercialisation de produits',1),('inter-skills','online-business','Vente et développement numérique',2),('inter-skills','crafts','Savoir-faire artisanal',3),('inter-skills','technical-trades','Compétences techniques complémentaires',4),('inter-skills','finance-accounting','Gestion financière de l’activité',5),
('inter-studies','primary-support','Fondamentaux et remédiation',1),('inter-studies','secondary-support','Consolidation scolaire',2),('inter-studies','university-support','Méthodologie et approfondissement',3),('inter-studies','english','Langue complémentaire',4),('inter-studies','chinese','Langue complémentaire',5),('inter-studies','sciences','Culture et raisonnement scientifiques',6),('inter-studies','technologies','Outils et compétences technologiques',7),
('inter-personal','personal-development','Développement personnel',1),('inter-personal','fitness-weight-loss','Habitudes et forme physique',2),('inter-personal','beauty-aesthetics','Image et estime de soi',3),('inter-personal','skincare','Soin personnel',4),('inter-personal','marketing','Communication et visibilité personnelle',5),
('inter-family','pregnancy-education','Étapes de la grossesse',1),('inter-family','early-childhood-0-3','Petite enfance',2),('inter-family','early-childhood-3-7','Enfance',3),('inter-family','children-8-14','Pré-adolescence et adolescence',4),('inter-family','youth-15-22','Transition vers l’âge adulte',5),('inter-family','couple-harmony','Vie de couple',6),('inter-family','future-spouses-young-mothers','Préparation conjugale et maternité',7),
('skills-studies','agriculture-market-gardening','Pratique agricole',1),('skills-studies','poultry','Pratique de l’élevage',2),('skills-studies','fish-farming','Pratique de la pisciculture',3),('skills-studies','technical-trades','Pratique technique',4),('skills-studies','sciences','Fondements scientifiques',5),('skills-studies','technologies','Outils numériques et technologiques',6),('skills-studies','finance-accounting','Gestion et calculs appliqués',7),
('skills-personal','online-business','Développement d’une activité numérique',1),('skills-personal','crafts','Compétence métier',2),('skills-personal','technical-trades','Compétence technique',3),('skills-personal','sales','Vente et relation client',4),('skills-personal','marketing','Marketing et acquisition',5),('skills-personal','personal-development','Discipline et posture personnelle',6),('skills-personal','finance-accounting','Gestion de l’activité',7)
) v(pathway_key,source_key,note,sort_order)
join public.academy_subprojects path on path.subproject_key=v.pathway_key
join public.academy_subprojects src on src.subproject_key=v.source_key;
