/* ============================================================================
 * GI MULTI COMERCIO — Catálogo pesquisado na internet e regras de equivalência
 * O MESMO arquivo roda no PC (main.js e tela) e no aplicativo do celular.
 *
 * Fontes conferidas em dezembro/2026:
 *   Tabela de conversão JSA .... chavesjsa.com.br/tabela-de-conversao
 *   Tabela de conversão RCA .... chavesrca.com.br/pages/Tabela-de-Conversao.html
 *   Forte Chaves (gavetas) ..... fortechaves.com.br/chaves-automotivas
 *   Catálogo eletrônico JMA .... ecatalogo.jma.es
 *   Conversor da Dovale
 * Só entrou o que duas informações confirmavam ou que não contrariava o banco.
 *
 * Para acrescentar dados: mexa em DADOS e aumente VERSAO. O programa aplica
 * sozinho uma vez, só nos campos VAZIOS, e nunca troca o que foi digitado.
 * ============================================================================ */
(function (raiz, fabrica) {
  const lib = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else raiz.CatalogoChaves = lib;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSAO = 1;
  const DATA = 'dezembro de 2026';
  const DADOS = {
    // Códigos que faltavam: { ID da chave: { campo: código } }
    preencher: {
      "2": {"silca":"PZ6","jma":"PAP-5"},
      "4": {"silca":"PDO22R"},
      "5": {"silca":"AUC1","jma":"ARO-1D"},
      "7": {"silca":"FAM5","jma":"FAM-1"},
      "8": {"silca":"PDO22R"},
      "10": {"silca":"FAM6"},
      "15": {"silca":"LAF2","jma":"LAF-1D"},
      "24": {"silca":"PDO11","jma":"PAD-3"},
      "25": {"silca":"PDO23","jma":"PAD-3D"},
      "30": {"silca":"PAC1R"},
      "35": {"silca":"LAF3"},
      "74": {"silca":"SAM6"},
      "81": {"silca":"AL1","jma":"AMA-1D"},
      "97": {"gold":"55","jas":"637","dovale":"55"},
      "98": {"gold":"56","jas":"213","dovale":"56"},
      "117": {"silca":"AL050"},
      "129": {"silca":"XPZ1","jma":"PAP-1X"},
      "133": {"silca":"XPDO2"},
      "135": {"silca":"PZ7"},
      "142": {"silca":"FAM8","jma":"FAM-2"},
      "165": {"gold":"106"},
      "188": {"gold":"166","jas":"287","dovale":"166"},
      "198": {"silca":"HU46","jma":"OP-S"},
      "200": {"silca":"YM28","jma":"OP-D"},
      "223": {"gold":"7"},
      "224": {"gold":"2"},
      "235": {"gold":"230","jas":"53","dovale":"230"},
      "236": {"gold":"199"},
      "253": {"gold":"8"},
      "280": {"silca":"AL1","jma":"AMA-1D"},
      "285": {"silca":"LN1"},
      "289": {"silca":"XPL4P"},
      "299": {"silca":"PZ8"},
      "301": {"silca":"AL2"},
      "341": {"silca":"BRA6R"},
      "346": {"silca":"SAM1R","jma":"FEC-3D"},
      "347": {"silca":"BRA10R"},
      "397": {"silca":"SAM4"},
      "403": {"gold":"565","jas":"527","dovale":"565"},
      "406": {"silca":"GOD3"},
      "432": {"gold":"667","jas":"22","dovale":"197"},
      "439": {"silca":"PZ9"},
      "441": {"silca":"PDO21","jma":"PAD-6"},
      "442": {"silca":"PDO18","jma":"PAD-5"},
      "451": {"silca":"PDO19"},
      "452": {"silca":"PDO18R"},
      "453": {"silca":"PDO21R"},
      "460": {"silca":"PDO20"},
      "461": {"silca":"YA1R","jma":"YA-6I"},
      "480": {"silca":"XPDO1P"},
      "490": {"silca":"PZ14"},
      "496": {"silca":"UL058","jma":"U-25D"},
      "505": {"silca":"GL22R"},
      "506": {"silca":"XMLN2"},
      "531": {"gold":"665","jas":"28","dovale":"195"},
      "627": {"silca":"SAM11R"},
      "633": {"silca":"HU46","jma":"OP-S"},
      "637": {"silca":"SAM1"},
      "642": {"silca":"AUC5"},
      "643": {"silca":"SAM9R"},
      "658": {"silca":"AUC6","jma":"ARO-2"},
      "670": {"silca":"SAM13"},
      "674": {"silca":"FRZ2"},
      "685": {"silca":"LAF6"},
      "686": {"silca":"AMC3"},
      "687": {"silca":"SAM15R"},
      "692": {"silca":"SAM14"},
      "759": {"silca":"SOP16R"},
      "762": {"silca":"SVN1"},
      "781": {"silca":"XAL1P"},
      "793": {"silca":"SAM12R"},
      "807": {"silca":"TRF4"},
      "835": {"silca":"SAM16R"},
      "878": {"silca":"HDL3"},
      "886": {"silca":"SOP18R"},
      "919": {"gold":"1080","jas":"1094","dovale":"989"},
      "1090": {"jas":"1258"},
      "1105": {"jas":"1293","dovale":"1181"},
      "GOLD-75": {"silca":"BRA8R"},
      "DOVALE-674": {"gold":"1122"},
      "GOLD-T1142": {"jas":"1170","dovale":"617"},
      "TZ-4": {"gold":"713","dovale":"184"},
      "GOLD-T713": {"dovale":"184"},
      "GOLD-T667": {"jas":"22"},
      "870G": {"gold":"GATM00021","jas":"A241072","silca":"SIP35"},
      "647G": {"gold":"GATM00035","jas":"A240869","silca":"GT10","jma":"FI-11"},
      "613G": {"gold":"GATM00001","jas":"A240868","silca":"SIP35CP"},
      "1036G": {"gold":"GATM00103","jas":"A241096","silca":"SIP22","jma":"FI-16P1"},
      "742G": {"gold":"GATM00019","jas":"A240864","silca":"SIP22","jma":"FI-16P1"},
      "568G": {"gold":"GATM00045","jas":"A240874","silca":"HU46","jma":"OP-S"},
      "972G": {"gold":"GATM00062","jas":"A241018","silca":"HU100","jma":"OP-11C1"},
      "574G": {"gold":"GATM00046","jas":"A240888","silca":"HU43","jma":"OP-WHP"},
      "671G": {"gold":"GATM00044","jas":"A240929","silca":"YM28","jma":"OP-D"},
      "611G": {"gold":"GATM00042","jas":"A240876","silca":"YM28","jma":"OP-D"},
      "572G": {"gold":"GATM00041","jas":"A240867","silca":"GM40","jma":"GM-25"},
      "902G": {"gold":"GATL00004","jas":"A241285","silca":"HON66","jma":"HOND-31P"},
      "669G": {"gold":"GATM00065","jas":"A240875","silca":"FO38R"},
      "630G": {"gold":"GATM00038","jas":"A240866","silca":"FO38R"},
      "638G": {"gold":"GATM00039","silca":"FO30","jma":"FO-8D"},
      "617G": {"gold":"GATM00037","jas":"A240985","silca":"FO21","jma":"FO-6P"},
      "629G": {"gold":"GATM00051","jas":"A240865","silca":"FO10","jma":"FO-TX"},
      "777G": {"gold":"GATM00060","jas":"A241050","silca":"NSN14","jma":"DAT-15"},
      "582G": {"gold":"GATM00005","jas":"A240871","silca":"HU49R","jma":"VO-2DP"},
      "678G": {"gold":"GATM00011","jas":"A240877","silca":"NE73","jma":"NE-38"},
      "1035G": {"gold":"GATM00010","jas":"A241150","silca":"VAC102","jma":"VA-34P1"},
      "373G": {"gold":"GATM00007","jas":"A240907","silca":"HU49","jma":"VO-2"},
      "365G": {"gold":"GATM00004","jas":"A240870","silca":"HU70","jma":"VO-8P1"},
      "650G": {"gold":"GATM00036","jas":"A240863","silca":"HU66","jma":"HU-HAAP1"},
      "583G": {"gold":"GATM00030","jas":"A240872","silca":"WT9"},
      "635G": {"gold":"GATM00003","jas":"A240889","silca":"HU49A"},
      "665G": {"gold":"GATM00052","jas":"A240879","silca":"TOY47","jma":"TOYO-19P"},
      "654G": {"gold":"GATM00043","jas":"A240881","silca":"TOY43","jma":"TOYO-15"},
      "889G": {"gold":"GATM00029","jas":"A241255","silca":"SZ12T"},
      "758G": {"gold":"GATM00061","jas":"A241097","silca":"HU23","jma":"ME-HD"},
      "772G": {"gold":"GATM00032","jas":"A240942","silca":"YM15","jma":"ME-HM"},
      "648G": {"gold":"GATM00078","jas":"A240013","silca":"SX9","jma":"SIX-3P1"},
      "791G": {"gold":"GATM00066","jas":"A240997","silca":"MIT8","jma":"MIT-7"},
      "726G": {"gold":"GATM00056","jas":"A240883","silca":"NE73","jma":"NE-38"},
      "660G": {"gold":"GATM00048","jas":"A240882","silca":"NE72","jma":"NE-36"},
      "667G": {"gold":"GATM00053","jas":"A240886","silca":"VA2"}
    },
    // Chaves que não existiam no banco
    novas: [
      {"id":"GOLD-T1098","nome":"Soprano Tetra (RCA 58901)","marca":"Soprano","gold":"1098"},
      {"id":"GOLD-T1180","nome":"Aliança Tetra (RCA 5088)","marca":"Aliança","gold":"1180","jas":"1201","dovale":"880"},
      {"id":"GOLD-T1116","nome":"Soprano Tetra (RCA 56111)","marca":"Soprano","gold":"1116","dovale":"1116"},
      {"id":"DOVALE-1220","nome":"Pado Gorje (RCA 560)","marca":"Pado","gold":"11","jas":"12","dovale":"1220"},
      {"id":"DOVALE-2220","nome":"Pado Gorje (RCA 600)","marca":"Pado","dovale":"2220"},
      {"id":"DOVALE-2090","nome":"Aliança Gorje (RCA 510)","marca":"Aliança","dovale":"2090"},
      {"id":"DOVALE-1484","nome":"Brasil Gorje (RCA 530)","marca":"Brasil","dovale":"1484"},
      {"id":"DOVALE-1227","nome":"Stam Gorje (RCA 540)","marca":"Stam","dovale":"1227"},
      {"id":"DOVALE-2120","nome":"Soprano Gorje (RCA 550)","marca":"Soprano","dovale":"2120"},
      {"id":"GOLD-GATM00070","nome":"BMW Série 1/3/5/6/X5 e Range Rover, gaveta p/ chip","marca":"BMW","gold":"GATM00070","jas":"A240027","jma":"BM-6P","silca":"HU92"},
      {"id":"GOLD-GATM00072","nome":"Ford New Fiesta/Ka/Focus/EcoSport, pantográfica c/ gaveta p/ chip","marca":"Ford","gold":"GATM00072","jas":"A241284","jma":"FO-24C1","silca":"HU101"},
      {"id":"GOLD-GATM00067","nome":"Renault Clio (todos), gaveta p/ chip","marca":"Renault","gold":"GATM00067","jas":"A241353","jma":"NE-38","silca":"NE73"},
      {"id":"GOLD-GATM00006","nome":"Troller, gaveta p/ chip","marca":"Troller","gold":"GATM00006","silca":"WT9"},
      {"id":"GOLD-GATM00009","nome":"Alfa Romeo 164, gaveta p/ chip","marca":"Alfa Romeo","gold":"GATM00009"},
      {"id":"GOLD-GATM00008","nome":"Alfa Romeo 145/146/155/GTV/Spider, gaveta p/ chip","marca":"Alfa Romeo","gold":"GATM00008"},
      {"id":"GOLD-GATM00020","nome":"Mercedes Classe A 1999 a 2005, gaveta p/ chip","marca":"Mercedes","gold":"GATM00020","jas":"A241208","jma":"ME-7P","silca":"HU64P"},
      {"id":"GOLD-GATM00055","nome":"Peugeot 406 1997 a 2004, pantográfica c/ gaveta p/ chip","marca":"Peugeot","gold":"GATM00055","jma":"NE-51P2","silca":"NE78"},
      {"id":"GOLD-GATM00082","nome":"Fiat Palio/Uno/Punto/Stilo/Idea/Cronos, gaveta destaca cabeça","marca":"Fiat","gold":"GATM00082"},
      {"id":"GOLD-GATM00081","nome":"Fiat Palio e Uno Fire (yale), gaveta destaca cabeça","marca":"Fiat","gold":"GATM00081"},
      {"id":"GOLD-GATM00117","nome":"Honda Moto CB 500/NC 750, pantográfica c/ gaveta","marca":"Honda","gold":"GATM00117","silca":"HON77"},
      {"id":"GOLD-GATM00064","nome":"Yamaha Moto MT-03/Fazer 250/R3 lado esquerdo, gaveta","marca":"Yamaha","gold":"GATM00064","jas":"A241279"},
      {"id":"GOLD-GATM00076","nome":"Kawasaki Z800/Z900/Z1000/ZX-10R, gaveta","marca":"Kawasaki","gold":"GATM00076","jma":"KAW-6P","silca":"KW14"}
    ],
    // Uma serve no lugar da outra: [chave, chave, por quê]
    pares: [
      ["280","81","RCA dá como a mesma chave (RCA 5072)"],
      ["919","1017","RCA dá como a mesma chave (RCA 50801)"],
      ["GOLD-T1180","782","Mesmo Dovale 880"],
      ["TZ-4","GOLD-T713","JSA dá como a mesma chave (RCA 4317)"],
      ["531","GOLD-T665","JSA dá como a mesma chave (RCA 2566)"],
      ["432","GOLD-T667","JSA dá como a mesma chave (RCA 3766)"],
      ["GOLD-1","23","Dovale indica como equivalente"],
      ["GOLD-12","11","Dovale indica como equivalente"],
      ["440","97","Dovale indica como equivalente"],
      ["450","98","Dovale indica como equivalente"],
      ["GOLD-75","14","Dovale indica como equivalente"],
      ["64","176","Dovale indica como equivalente"],
      ["178","176","Dovale indica como equivalente"],
      ["GOLD-164","40","Dovale indica como equivalente"],
      ["58","188","Dovale indica como equivalente"],
      ["185","188","Dovale indica como equivalente"],
      ["GOLD-170","39","Dovale indica como equivalente"],
      ["GOLD-177","40","Dovale indica como equivalente"],
      ["GOLD-T665","432","Dovale indica como equivalente"],
      ["GOLD-837","627","Dovale indica como equivalente"],
      ["GOLD-254","40","Dovale indica como equivalente"],
      ["GOLD-258","131","Dovale indica como equivalente"],
      ["GOLD-289","136","Dovale indica como equivalente"],
      ["GOLD-373","174","Dovale indica como equivalente"],
      ["GOLD-429","622","Dovale indica como equivalente"],
      ["GOLD-468","282","Dovale indica como equivalente"],
      ["GOLD-533","421","Dovale indica como equivalente"],
      ["GOLD-550","357","Dovale indica como equivalente"],
      ["GOLD-565","403","Dovale indica como equivalente"],
      ["GOLD-638","292","Dovale indica como equivalente"],
      ["GOLD-T639","402","Dovale indica como equivalente"],
      ["GOLD-698","296","Dovale indica como equivalente"],
      ["GOLD-906","717","Dovale indica como equivalente"],
      ["GOLD-781","215","Dovale indica como equivalente"],
      ["GOLD-921","745","Dovale indica como equivalente"],
      ["GOLD-1169","1021","Dovale indica como equivalente"],
      ["GOLD-1178","1018","Dovale indica como equivalente"]
    ],
    // Conversor: [RCA, JSA, marca, Gold, JAS, Land, Dovale, Silca, ID no banco]
    tabela: [
      ["5792","Z-484","Pado","297","202","25","297","PDO23","25"],
      ["59411","","Stam","1149","1188","","","","1039"],
      ["5617","","Papaiz","716","819","490","716","PZ14","490"],
      ["531","","Aliança","31","178","117","31","AL050","117"],
      ["5072","Z-422","Aliança","72","201/316","280/81","72","AL1","280"],
      ["5684","","Soprano","677","33","486","","","486"],
      ["580","","Banheiro","230","53","235","230","","235"],
      ["58901","","Soprano","1098","","","","","GOLD-T1098"],
      ["5121","","Aliança","1211","1293","","1181","","1105"],
      ["5774","Z-464","Aliança","477","358","301","477","AL2","301"],
      ["5558","Z-454","Franzmar","855","801","674","672","FRZ2","674"],
      ["5003","Z-470","Fama","30","184","7","30","FAM5","7"],
      ["5484","","Amelco / AGL","848/1071","834/947","686/905","348","AMC3","686"],
      ["5553","Z-482","Fama","355","280","104","355","","104"],
      ["557","","Brasil","75","238","14","75","BRA8R","GOLD-75"],
      ["5030","","Fama","303","27","142","303","FAM8","142"],
      ["592","","Fama","29","26","10","29","FAM6","10"],
      ["5874","","Brasil","478","517","347","478","BRA10R","347"],
      ["5215","","Brasil","512","","341","512","BRA6R","341"],
      ["5238","Z-436","Arouca","832","823","658","227","AUC6","658"],
      ["527","","Arouca","27","12","5","27","AUC1","5"],
      ["52501","","Haga","1052","1034","856","980","","856"],
      ["59201","","Haga","1129","1119","965","1007","","965"],
      ["50301","","Haga","1130","1116","964","1004","","964"],
      ["50101","","Haga","1131","1117","966","1005","","966"],
      ["57111","","Hela","1117","1114","962","968","","962"],
      ["58111","","Hela","1118","1115","961","969","","961"],
      ["5965","Z-452","Gold","596","533","406","596","GOD3","406"],
      ["52701","","Gold","1072","1077","745","1072","","900"],
      ["5127","Z-474","Imab","721","739","496","721","UL058","496"],
      ["5256","","HDL","652","602","456","652","","456"],
      ["5337","","Globe","733","657","505","733","GL22R","505"],
      ["53601","Z-440","HDL","1063","1022","878","850","HDL3","878"],
      ["5457","Z-472","HDL","714","682","461","714","YA1R","461"],
      ["5858","","La Fonte","858","803","685","238","LAF6","685"],
      ["50801","","MGM","1080","1094","919/1017","989","","919"],
      ["5270","","La Fonte","270","192","35","270","LAF3","35"],
      ["5415","","LN","514","442","285","514","LN1","285"],
      ["561","","La Fonte","16","186","15","16","LAF2","15"],
      ["5196","","Pado","691","591","451","691","PDO19","451"],
      ["578","","Pacri","87","149","30","87","PAC1R","30"],
      ["5583","","Stam","385","218","115","385","","115"],
      ["5738","","Stam","837","809","627","216","","GOLD-837"],
      ["5823","","Stam","328","695","","328","","872"],
      ["5807","","Pado","708","607","460","708","PDO20","460"],
      ["5241","Z-478","Papaiz","142","38","2","142","PZ6","2"],
      ["5285","Z-468","Papaiz","582","355","439","582","PZ9","439"],
      ["5709","","Silvana","907","992","762","942","SVN1","762"],
      ["5886","","Pado","688","605","453","688","PDO21R","453"],
      ["52601","","Soprano","1062","925","886","982","SOP18R","886"],
      ["50150","Z-434","Papaiz","150","175","3","150","","3"],
      ["5277","","Soprano","772","771","501","772","","603"],
      ["54911","","Soprano","1194","1258","","1104","","1090"],
      ["5259","Z-428","Soprano","952","930","759","445","SOP16R","759"],
      ["5088","","Aliança","1180","1201","","880","","GOLD-T1180"],
      ["5358","","Aliança","853","982","781","580","XAL1P","781"],
      ["514","Z-438","3F","1040","1006","807","851","TRF4","807"],
      ["5275","","Brasil","572","25","396","667","","396"],
      ["5219","","Polyfort","912","1016","748","333","","748"],
      ["58401","","3 Círculos","1048","","868","","","868"],
      ["59001","","Haga","1009","1039","774","869","","774"],
      ["5476","","Hela","1122","2","","674","","DOVALE-674"],
      ["5716","","Pado","1142","1170","","617","","GOLD-T1142"],
      ["5013","","Pado","310","1","133","310","XPDO2","133"],
      ["5773","","Papaiz","377","3","289","377","XPL4P","289"],
      ["5427","","Milano","724","912","506","724","XMLN2","506"],
      ["5816","Z-816","Pado","618","19","480","618","XPDO1P","480"],
      ["5381","Z-0183","Papaiz","183","2","129","183","XPZ1","129"],
      ["5346","","Soprano","643","16","","","","436"],
      ["56111","","Soprano","1116","","","1116","","GOLD-T1116"],
      ["560","","Pado","GJ11","12","","1220","","DOVALE-1220"],
      ["570","","Fama","GJ7","5","223","1207","","223"],
      ["600","","Pado","","","","2220","","DOVALE-2220"],
      ["510","","Aliança","","","","2090","","DOVALE-2090"],
      ["530","","Brasil","","","","1484","","DOVALE-1484"],
      ["540","","Stam","","","","1227","","DOVALE-1227"],
      ["550","","Soprano","","","","2120","","DOVALE-2120"],
      ["5496","","Pado","694","592","451","694","","454"],
      ["5396","Z-432","Pado","693","604","441","693","PDO21","441"],
      ["5571","Z-442","Pado","175","122","4","175","PDO22R","4"],
      ["5971","Z-444","Pado","179","135","8","179","PDO22R","8"],
      ["5300","Z-466","Pado","300","205","24","300","PDO11","24"],
      ["5707","","Pado","707","606","459","707","","459"],
      ["50682","Z-420","Pado","682","590","442","682","PDO18","442"],
      ["5786","Z-488","Pado","687","585","452","687","PDO18R","452"],
      ["5824","Z-450","Papaiz","428","290","135","428","PZ7","135"],
      ["5915","Z-430","Papaiz","519","354","299","519","PZ8","299"],
      ["547","Z-460","Stam","605","99","74","605","SAM6","74"],
      ["5116","","Stam","611","531","399","611","","399"],
      ["5534","Z-426","Stam","543","429","346","543","SAM1R","346"],
      ["5664","Z-476","Stam","544","466","637","544","SAM1","637"],
      ["5666","Z-506","Stam","999","991","793","944","SAM12R","793"],
      ["513","Z-486","Stam","1030","1019","835","943","SAM16R","835"],
      ["5706","Z-516","Stam","607","539","397","607","SAM4","397"],
      ["50799","Z-424","Stam","799","800","627","799","SAM11R","627"],
      ["50111","","Stam","1110","793","","1110","","GOLD-1110"],
      ["52111","","Stam","1112","818","","1112","","GOLD-1112"],
      ["56801","","Stam","1086","1074","898","1086","","898"],
      ["5078","Z-456","Stam","870","1012","692","208","SAM14","692"],
      ["5658","Z-492","Stam","856","845","683","218","","683"],
      ["5838","Z-458","Stam","838","1013","687","206","SAM15R","687"],
      ["","Z-446","Stam","795","793","643","200","SAM9R","643"],
      ["","Z-448","Stam","846","818","670","203","SAM13","670"],
      ["","Z-462","Arouca","817","506","642","127","AUC5","642"],
      ["","Z-480","Fama","356","279","101","356","","101"],
      ["","Z-490","AGL","2","1","23","","","23"],
      ["4317","Z-317","Stam","713","","TZ-4","184","","TZ-4"],
      ["2566","Z-566","Stam","665","28","531","195","","531"],
      ["3766","Z-766","Stam","667","22","432","197","","432"]
    ]
  };

  const CODIGOS = ['gold', 'jas', 'dovale', 'silca', 'jma'];
  const NOMES = { land: 'Land', gold: 'Gold', jas: 'JAS', dovale: 'Dovale', silca: 'Silca', jma: 'JMA', rca: 'RCA', jsa: 'JSA' };

  const semAcento = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const codigo = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
  const separar = (s) => String(s || '').split(/[\/;,]/).map(codigo).filter(Boolean);
  const subs = (c) => (c && Array.isArray(c.substituicoes) ? c.substituicoes : []);

  // ---------------- TIPO E LADO DA CHAVE ----------------
  const VEICULOS = /^(vw|volkswagen|gm|chevrolet|ford|fiat|honda|yamaha|suzuki|kawasaki|dafra|kasinski|mercedes|scania|volvo|iveco|toyota|nissan|mitsubishi|mazda|subaru|hyundai|kia|peugeot|citroen|renault|audi|seat|bmw|alfa romeo|land rover|jeep|chrysler|lada|troller|triumph|effa|cagiva|sundown|chery|jac|porsche|john deere|komatsu)\b/;

  /** 'tetra' | 'gorje' | 'auto' | 'plana' — o mesmo número em tipos diferentes NÃO é a mesma chave */
  function tipoDe(c) {
    const nome = semAcento(c.nome), cat = semAcento(c.categoria);
    if (/^TZ-|^GOLD-T\d/.test(c.id) || /tetra/.test(nome) || cat === 'tetra zamac') return 'tetra';
    if (/^GOLD-GJ/.test(c.id) || (/^\d+[a-z]?\.?\s/.test(nome) && !/^3f?\s*f/.test(nome)) || /gorje|algema|escrivaninha|banheiro/.test(`${nome} ${cat}`)) return 'gorje';
    if (VEICULOS.test(semAcento(c.marca)) || VEICULOS.test(nome) || /automotiva/.test(cat)) return 'auto';
    return 'plana';
  }

  /** L.Y e L.UM são o mesmo perfil espelhado: uma nunca entra no lugar da outra */
  const ladoDe = (c) => (/L\.?\s?UM\b/i.test(c.nome || '') ? 'UM' : /L\.?\s?Y\b/i.test(c.nome || '') ? 'Y' : '');
  const ladosCombinam = (a, b) => !ladoDe(a) || !ladoDe(b) || ladoDe(a) === ladoDe(b);

  // ---------------- O QUE SERVE NO LUGAR ----------------
  /**
   * Junta o que foi cadastrado à mão (nos dois sentidos) com as chaves que têm o mesmo código de fabricante.
   * Devolve [{ id, motivo, origem: 'cadastrada'|'volta'|'codigo', cuidado }], as com estoque primeiro.
   */
  function acharSubstitutas(c, chaves) {
    if (!c) return [];
    const achadas = new Map();
    const por = (id, motivo, origem) => {
      if (id === c.id) return;
      const k = chaves[id];
      if (achadas.has(id)) { if (motivo && !achadas.get(id).motivo) achadas.get(id).motivo = motivo; return; }
      achadas.set(id, { id, motivo, origem, cuidado: Boolean(k) && !ladosCombinam(c, k) });
    };
    subs(c).forEach((s) => por(s.id, s.nota || '', 'cadastrada'));

    const meuTipo = tipoDe(c);
    const meus = CODIGOS.map((m) => [m, new Set(separar(c[m]))]).filter(([, s]) => s.size);
    const base = (String(c.id).match(/^(\d+)[A-Z]{0,2}$/) || [])[1];

    for (const k of Object.values(chaves)) {
      if (k.id === c.id) continue;
      const volta = subs(k).find((s) => s.id === c.id);
      if (volta) { por(k.id, volta.nota || '', 'volta'); continue; }
      if (achadas.has(k.id) || !ladosCombinam(c, k)) continue;
      let motivo = '';
      for (const [m, s] of meus) {
        const igual = separar(k[m]).find((v) => s.has(v));
        if (igual) { motivo = m === 'silca' ? `Mesmo perfil Silca ${igual}` : `Mesmo código ${NOMES[m]} ${igual}`; break; }
      }
      if (!motivo && base && (String(k.id).match(/^(\d+)[A-Z]{0,2}$/) || [])[1] === base) motivo = `Mesma lâmina da Land ${base}, cabeça diferente`;
      if (motivo && tipoDe(k) === meuTipo) por(k.id, motivo, 'codigo');
    }
    const estoque = (x) => (chaves[x.id] ? parseInt(chaves[x.id].estoque, 10) || 0 : -1);
    const ordem = { cadastrada: 0, volta: 0, codigo: 1 };
    return [...achadas.values()].sort((a, b) =>
      (a.cuidado - b.cuidado) || ((estoque(b) > 0) - (estoque(a) > 0)) || (ordem[a.origem] - ordem[b.origem]) || a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  }

  // ---------------- CONVERSOR (TODAS AS MARCAS + RCA E JSA) ----------------
  const LINHAS = DADOS.tabela.map(([rca, jsa, marca, gold, jas, land, dovale, silca, id]) => ({ rca, jsa, marca, gold, jas, land, dovale, silca, id }));

  /** Onde esse código aparece? marca = '' procura em todas. Só vale código igual, nunca "parecido". */
  function converter(texto, marca, chaves) {
    const q = codigo(texto);
    if (!q) return [];
    const saida = new Map();
    const junta = (chave, linha, onde) => {
      if (!saida.has(chave)) saida.set(chave, { ...linha, onde: [] });
      const r = saida.get(chave);
      if (!r.onde.includes(onde)) r.onde.push(onde);
      Object.keys(linha).forEach((k) => { if (!r[k] && linha[k]) r[k] = linha[k]; });
    };
    for (const c of Object.values(chaves)) {
      for (const m of ['land', ...CODIGOS]) {
        if (marca && marca !== m) continue;
        if (separar(c[m]).includes(q) || (m === 'land' && codigo(c.id) === q)) {
          junta(c.id, { id: c.id, marca: c.marca, land: c.land, gold: c.gold, jas: c.jas, dovale: c.dovale, silca: c.silca, jma: c.jma }, NOMES[m]);
        }
      }
    }
    LINHAS.forEach((l, i) => {
      for (const m of ['rca', 'jsa', 'land', 'gold', 'jas', 'dovale', 'silca']) {
        if (marca && marca !== m) continue;
        const cods = m === 'jsa' ? [...separar(l.jsa), ...separar(l.jsa).map((x) => x.replace(/^Z-?/, ''))] : separar(l[m]);
        if (!cods.includes(q)) continue;
        const c = chaves[l.id];
        const cheia = c ? { id: c.id, marca: c.marca || l.marca, land: c.land, gold: c.gold || l.gold, jas: c.jas || l.jas, dovale: c.dovale || l.dovale, silca: c.silca || l.silca, jma: c.jma } : { ...l, id: '' };
        junta(c ? c.id : `linha${i}`, { ...cheia, rca: l.rca, jsa: l.jsa }, NOMES[m]);
      }
    });
    // Completa RCA e JSA das chaves achadas pelos outros códigos
    for (const r of saida.values()) {
      if (!r.id || r.rca || r.jsa) continue;
      const l = LINHAS.find((x) => x.id === r.id);
      if (l) { r.rca = l.rca; r.jsa = l.jsa; }
    }
    return [...saida.values()];
  }

  const porRca = new Map();
  LINHAS.forEach((l) => separar(l.rca).forEach((r) => { if (l.id) porRca.set(r, [...(porRca.get(r) || []), l.id]); }));
  /** IDs das chaves que têm esse código RCA */
  const idsPorRca = (texto) => porRca.get(codigo(String(texto || '').replace(/^\s*rca\s*[-:]?\s*/i, ''))) || [];

  // ---------------- APLICAR NO BANCO ----------------
  /** Completa campos vazios, cria as chaves que faltam e liga os pares equivalentes. */
  function aplicar(chaves, { apagadas = {} } = {}) {
    const r = { chavesCompletadas: 0, codigos: 0, novas: [], ligacoes: 0, total: 0 };
    for (const [id, campos] of Object.entries(DADOS.preencher)) {
      const c = chaves[id];
      if (!c) continue;
      let n = 0;
      for (const [campo, v] of Object.entries(campos)) if (!String(c[campo] || '').trim()) { c[campo] = v; n++; }
      if (n) { r.chavesCompletadas++; r.codigos += n; }
    }
    for (const nova of DADOS.novas) {
      if (chaves[nova.id] || apagadas[nova.id]) continue;
      const t = tipoDe(nova);
      const jaTem = nova.gold && t !== 'gorje' && Object.values(chaves).some((k) => tipoDe(k) === t && separar(k.gold).some((g) => separar(nova.gold).includes(g)));
      if (jaTem) continue;
      chaves[nova.id] = { land: '', categoria: 'Geral', marca: '', gold: '', jas: '', dovale: '', jma: '', silca: '', preco: '', local: '', ...nova, estoque: 0, fotoCustom: '', substituicoes: [] };
      r.novas.push(nova.id);
    }
    for (const [a, b, nota] of DADOS.pares) {
      if (!chaves[a] || !chaves[b] || !ladosCombinam(chaves[a], chaves[b])) continue;
      if (ligar(chaves, a, b, nota)) r.ligacoes++;
    }
    r.total = r.codigos + r.novas.length + r.ligacoes;
    return r;
  }

  /** Liga duas chaves nos dois sentidos. Devolve false se já estavam ligadas. */
  function ligar(chaves, a, b, nota) {
    let mudou = false;
    for (const [de, para] of [[a, b], [b, a]]) {
      if (subs(chaves[de]).some((s) => s.id === para)) continue;
      chaves[de].substituicoes = [...subs(chaves[de]), { id: para, nota: nota || '' }];
      mudou = true;
    }
    return mudou;
  }

  // ---------------- PREÇO ----------------
  /** "R$ 1.234,5" → "1234.50" | vazio ou zero → "" */
  function normalizarPreco(v) {
    if (typeof v === 'number') return v > 0 && Number.isFinite(v) ? v.toFixed(2) : '';
    let s = String(v === null || v === undefined ? '' : v).replace(/[^\d.,]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return n > 0 && n < 1000000 ? n.toFixed(2) : '';
  }
  const dinheiro = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  /** Muda preço, local e substituições em lote. Devolve quantas chaves mudaram. */
  function salvarCampos(chaves, mudancas) {
    let n = 0;
    for (const [id, m] of Object.entries(mudancas || {})) {
      const c = Object.prototype.hasOwnProperty.call(chaves, id) ? chaves[id] : null;
      if (!c || !m || typeof m !== 'object') continue;
      const antes = JSON.stringify([c.preco, c.local, c.substituicoes]);
      if (m.preco !== undefined) c.preco = normalizarPreco(m.preco);
      if (m.local !== undefined) c.local = String(m.local || '').trim().slice(0, 80);
      if (Array.isArray(m.substituicoes)) {
        c.substituicoes = m.substituicoes.filter((s) => s && s.id && s.id !== id).map((s) => ({ id: String(s.id), nota: String(s.nota || '').slice(0, 300) }));
      }
      if (JSON.stringify([c.preco, c.local, c.substituicoes]) !== antes) n++;
    }
    return n;
  }

  // ---------------- SAÚDE DO BANCO ----------------
  function diagnosticar(chaves) {
    const todas = Object.values(chaves);
    const r = { orfas: [], proprias: [], repetidas: [], umLado: [], ladoTrocado: [], tipoDiferente: [], duplicadas: [], semCodigo: [], semMarca: [], semPreco: [], semLocal: [] };
    const vistos = new Set();
    for (const c of todas) {
      const ids = new Set();
      for (const s of subs(c)) {
        if (s.id === c.id) { r.proprias.push([c.id, s.id]); continue; }
        if (!chaves[s.id]) { r.orfas.push([c.id, s.id]); continue; }
        if (ids.has(s.id)) { r.repetidas.push([c.id, s.id]); continue; }
        ids.add(s.id);
        const k = chaves[s.id];
        const par = [c.id, s.id].sort().join('|');
        if (!ladosCombinam(c, k)) { if (!vistos.has(par)) r.ladoTrocado.push([c.id, s.id]); }
        else if (tipoDe(c) !== tipoDe(k)) { if (!vistos.has(par)) r.tipoDiferente.push([c.id, s.id]); }
        else if (!subs(k).some((x) => x.id === c.id)) r.umLado.push([c.id, s.id]);
        vistos.add(par);
      }
      if (!CODIGOS.some((m) => c[m])) r.semCodigo.push(c.id);
      if (!c.marca) r.semMarca.push(c.id);
      if (!c.preco) r.semPreco.push(c.id);
      if (!c.local) r.semLocal.push(c.id);
    }
    // Duas fichas com exatamente os mesmos códigos e o mesmo número base costumam ser a mesma chave cadastrada 2 vezes
    const grupos = new Map();
    for (const c of todas) {
      if (!c.gold || !(c.jas || c.dovale)) continue;
      const k = [tipoDe(c), codigo(c.gold), codigo(c.jas), codigo(c.dovale), ladoDe(c)].join('|');
      grupos.set(k, [...(grupos.get(k) || []), c.id]);
    }
    grupos.forEach((g) => { if (g.length > 1) r.duplicadas.push(g); });
    return r;
  }

  return {
    VERSAO, DATA, LINHAS, NOMES, resumo: { completar: Object.keys(DADOS.preencher).length, novas: DADOS.novas.length, pares: DADOS.pares.length },
    aplicar, ligar, tipoDe, ladoDe, ladosCombinam, acharSubstitutas, converter, idsPorRca, codigo, separar,
    normalizarPreco, dinheiro, salvarCampos, diagnosticar
  };
});
