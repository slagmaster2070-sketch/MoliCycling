// Commons files reviewed and rejected as off-subject for the place they matched.
// scripts/resolve-photos.ts never stores a photo whose page URL contains one of these.
export const PHOTO_BLOCKLIST = [
  'Bombette_Martin', 'Paolo_Monti_-_Serie', 'Palermo_Teatro_Politeama', 'Secretary_Kerry', 'Dubai_Airshow',
  'Dublin_Marathon', 'Dubai_festival_city', 'Shopping_at_Dubai_Festival_City', 'Al_Raha_Bay', 'US_Navy_111210',
  'Alberobello_-_Trulli_del_Rione_Monti', 'METRO_C_Roma_Pigneto', 'Livorno,_via_roma', 'Ozolmui', 'Palazzo_Esercito',
  'Praia_da_Marinha', 'Mesola_-_Comune_di_Mesola', 'Risotto_de_gambas', 'Nancy_Reagan', 'Ipomoea_purpurea',
  'Ponte_del_Forno', 'Bernate_Ticino', 'Milano_-_metropolitana_-_stazion', 'Glacier_du_G', 'Museo_Alpino_Duca',
  'Valle_Orco_-_Ceresole', 'Savoy_Theatre_Monmouth', 'Termoli_-_centro_storico_veduta', 'Oasi_wwf_bosco',
  'Puente_de_San_Mart', 'Villa_dei_Misteri_train_station', 'Stazione_chiaia', 'BozzettoCristoVelato', 'Ramon_Casas', 'The_Dew_by_Adri', 'Cava_Coastline', 'Carrer_de_Proven', 'Piscina_Sant_Jordi', 'Edificio_Grassy', 'Site_of_the_Retiro_and_the_Prado', 'Carlos_Vermut', 'Chocolater%C3%ADa_San_Gin', 'La_Paloma,_Hamburg', 'Outdoor-Gym', 'Paella_de_fruit_de_mer', 'Santa_Cruz_de_La_Palma', 'des_del_c._Sant_Sebasti', 'Seat_Ibiza', 'Flaons_Morella', 'SES_ILLETES-MAJORKA', 'Ibiza_Ses_Salines_asv2023', 'Maho_Beach', 'Pla%C3%A7a_Sant_Jaume_6', 'Croissant_In_Austria', 'Paris_Mus%C3%A9es_2023070621', 'Pigalle_-_Les_3', 'Sainte_Chapelle,_Vincennes', 'Charles_Soulier', 'Castel_Frentano', 'Claustro_de_San_Gregorio',
  'Hala_Pharmacy', 'Wine_Drinking_in_a_Spring_Garden', 'ISS062-E-45326', 'Modern_Kuwaiti_sweets_(Knafeh)', 'Matcha_tea_latte', 'M-84AB-tanks', 'Kuwait_cosmopolis',
  'panorama_Ascona-2008', 'Pensilina_terminal_autobus', 'Glam_on_Tour_Montreux', 'national_parks_portfolio', 'Qatar_National_Day', 'Hubble_Reveals', 'Christmas_in_Lucerne_2019', 'World_Band_Festival_Luzern', 'LCCN2001701212', 'Geriebene_Kartoffeln', 'Lindt_%26_Spr', 'James_Gray_at_the_2026',
  'Santa_Maria_sopra_Minerva_(Rome)', 'The_Ponte_Delle_Torri_-_Spoleto_C.1840', 'PG-Perugia-1916-Collegio-del-Cambio', 'Mastro_Raphael_(Spoleto', 'Albano_Laziale_-_chiesa_di_San_Francesco',
  // grey sky / wrong subject, reviewed 2026-12-22
  'SanBasso_002', 'Avezzano_zampognari', 'praia_de_Lari', 'Pampanella_Contento',
  'Ponte_Vecchio_IMG_7979', 'Funerali_Duse_Asolo', 'Touring_Club_Italiano', 'Museo_Maffeiano', 'Panorama_di_Vittorio_Veneto', 'Collage_Vicenza', 'Ponte_San_Cristoforo',
];
export const isBlocked = (pageUrl?: string) => !!pageUrl && PHOTO_BLOCKLIST.some((b) => pageUrl.includes(b));
