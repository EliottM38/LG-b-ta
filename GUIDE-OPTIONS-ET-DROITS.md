# Options, tags et accès : préparation

Les fiches du parc conservent leurs champs existants. Les sélecteurs de ventilation et d'options complètent les textes sans effacer les autres informations. Une valeur absente reste inconnue ; elle n'est pas considérée comme une option absente.

Les tags d'articles sont saisis dans le champ existant, séparés par des virgules. Le site public les affiche séparément et permet de filtrer sur chacun. Le rôle gestionnaire de parc ne doit accéder qu'aux articles qui contiennent le tag `Location`.

La migration `sql/articles-tags-location.sql` prévoit le nouveau rôle `administrateur`, un accès complet pour les administrateurs et vice-présidents, et des protections restrictives pour les gestionnaires. La route `api/location-members.js` ne leur renvoie que les champs membres requis par les factures.

La migration et les changements applicatifs doivent être déployés ensemble. Avant application, vérifier les politiques effectives de Supabase et tester les rôles ; après application, vérifier séparément les connexions président, vice-président, administrateur et gestionnaire, les locations, les photos et les articles. Les comptes administrateur sont à créer ou associer dans Supabase Auth selon la procédure existante.

L'API Transport Manager reste utilisée dans l'espace de gestion. Aucun outil d'import ponctuel ne reste actif ; le site public courant lit uniquement les données du parc manuel. L'historique Git peut encore contenir d'anciennes versions de code.
