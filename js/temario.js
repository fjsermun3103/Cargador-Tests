/**
 * Clasificador: propone a qué tema de la oposición TAI pertenece cada pregunta.
 *
 * No usa inteligencia artificial: cada tema tiene una lista de términos, y gana
 * el tema que más puntos suma. Así funciona sin conexión y, si se equivoca, se
 * puede ver por qué y corregir la lista.
 *
 * El contenido de los temas sale del programa oficial (BOE-A-2025-26262, anexo V).
 * La numeración es la de los simulacros, que parten en dos el modelado de datos
 * (B3T1 y B3T2) y el tema de función pública (B1T4 y B1T5).
 *
 * Los términos son expresiones regulares sobre el texto en minúsculas y SIN TILDES.
 *   decisivas: bastan casi por sí solas, aunque se nombre otro tema (5 puntos, opcional)
 *   claves:   casi solo aparecen en ese tema (3 puntos)
 *   indicios: ayudan, pero también salen en otros (1 punto)
 *   portada:  cómo puede llamarse el tema en la portada del simulacro
 */
const TEMAS = {
  /* ---------- Bloque 1: Estado y Administración electrónica ---------- */
  B1T1: {
    nombre: 'Constitución y Corona',
    portada: 'ce|constitucion|corona',
    claves: 'derechos? fundamental(?:es)?|preambulo|corona|regencia|regente|tutor(?:a|ia)? del rey|principe heredero|sucesion en el trono|estado de (?:excepcion|sitio|alarma)|libertad ideologica|confesion(?:es)?|habeas corpus|fuerzas armadas|inviolabilidad del domicilio|derecho de asociacion|asociaciones|poderes publicos|derechos? y libertades|jefe del estado|privacion de libertad|gasto publico',
    indicios: 'constitucion(?: espanola)?|rey|derechos?|libertad(?:es)?|ciudadanos|espanoles|titulo i|huelga|recurso de amparo|refrend\\w+|tribunales ordinarios',
  },
  B1T2: {
    nombre: 'Cortes, Tribunal Constitucional y Defensor del Pueblo',
    portada: 'cortes|tribunal constitucional|defensor',
    decisivas: 'defensor del pueblo',
    claves: 'cortes generales|senado|senador(?:es)?|diputados y senadores|tribunal constitucional|defensor del pueblo|camaras|comisiones legislativas|proposicion(?:es)? de ley|proyectos? de ley|ley(?:es)? organicas?|ley de bases|ley ordinaria|delegacion legislativa|decretos? (?:legislativos?|leyes)|recurso de inconstitucionalidad|legitimad[oa]s? para interponer|tratados?|diputacion(?:es)? permanentes?|sesion(?:es)? (?:conjunta|extraordinaria)s?',
    indicios: 'congreso(?: de los diputados)?|diputados|constitucion|pleno|mayoria (?:absoluta|simple)|recurso de amparo|convalidacion',
  },
  B1T3: {
    nombre: 'Gobierno',
    portada: 'gobierno',
    claves: 'consejo de ministros|presidente del gobierno|miembros del gobierno|el gobierno se compone|ley 50/1997|mocion(?:es)? de censura|cuestion de confianza|ministros?|ministerios?|secretari(?:os|as) de estado|subsecretarios|comision(?:es)? delegadas?|disolucion de las camaras|disolvera|interpelacion(?:es)?|vicepresidentes?|secretariado del gobierno',
    indicios: 'gobierno|constitucion|congreso(?: de los diputados)?|real decreto|gabinetes?',
  },
  B1T4: {
    nombre: 'Transparencia y Agenda 2030',
    portada: 'transparencia|agenda 2030|ods',
    claves: 'transparencia|19/2013|buen gobierno|acceso a la informacion publica|publicidad activa|agenda 2030|desarrollo sostenible|ods \\d+',
    indicios: 'informacion publica|reutilizacion|gobernanza|subvencion(?:es)?',
  },
  B1T5: {
    nombre: 'Función pública (TREBEP)',
    portada: 'administracion|funcion publica|t?r?ebep|empleo publico|funcionarios?|empleados? publicos?',
    claves: 'trebep|ebep|empleado publico|5/2015|funcionarios?|personal laboral|toma de posesion|carrera profesional|promocion interna|provision de puestos|situaciones? administrativas?|servicios especiales|excedencia|incompatibilidades del personal|regimen disciplinario|faltas? (?:muy )?graves?|concurso|libre designacion|oferta de empleo',
    indicios: 'vacaciones|permisos? de|dias habiles|personal|principios? de conducta|administracion(?:es)? publicas?',
  },
  B1T6: {
    nombre: 'Igualdad, violencia de género y dependencia',
    portada: 'igualdad|genero|dependencia|discapacidad|lgtbi',
    claves: 'igualdad efectiva|3/2007|violencia de genero|1/2004|lgtbi|4/2023|personas trans|15/2022|discapacidad|dependencia y|39/2006|situacion de dependencia|1/2013|acoso (?:sexual|por razon de sexo)|planes? de igualdad|igualdad de trato|discriminacion (?:directa|indirecta|positiva)|conciliacion',
    indicios: 'igualdad|mujer(?:es)?|genero|discriminacion|accesibilidad universal|acoso',
  },
  B1T7: {
    nombre: 'Sociedad de la información y firma electrónica',
    portada: 'sociedad de la informacion|firma|identidad|dni|agenda digital|certificados?',
    claves: 'eidas|910/2014|6/2020|34/2002|lssi|firma electronica|sello electronico|dni ?e(?:lectronico)?|servicios? (?:electronicos )?de confianza|certificados? (?:electronicos?|cualificados?)|prestador(?:es)? de servicios|agenda digital|espana digital|sociedad de la informacion',
    indicios: 'firmante|identidad|cualificad[oa]s?|comercio electronico',
  },
  B1T8: {
    nombre: 'Protección de datos y derechos digitales',
    portada: 'proteccion de datos|rgpd|lopd\\w*|datos personales|derechos digitales',
    claves: 'proteccion de datos|rgpd|2016/679|3/2018|lopd\\w*|datos (?:de caracter )?personal(?:es)?|responsable del tratamiento|encargado del tratamiento|delegado de proteccion|derechos? (?:de supresion|al olvido|de portabilidad|de rectificacion|de oposicion)|derechos digitales|desconexion digital|evaluacion de impacto|aepd|seudonimizacion',
    indicios: 'tratamiento|interesado|consentimiento|supresion|portabilidad',
  },
  B1T9: {
    nombre: 'Acceso electrónico, ENS y ENI',
    portada: 'acceso electronico|ens|eni|esquemas?|procedimiento|39/2015|gestion electronica|administracion electronica',
    claves: '39/2015|40/2015|203/2021|esquema nacional|311/2022|4/2010|\\bens\\b|\\beni\\b|interoperabilidad|registro electronico|notificacion(?:es)? electronicas?|expediente electronico|documento electronico|copias? autenticas?|procedimiento administrativo|norma tecnica|categoria (?:basica|media|alta)|politica de seguridad',
    indicios: 'registro|notificacion(?:es)?|medios electronicos|interesados?|medidas de seguridad',
  },
  B1T10: {
    nombre: 'Sedes, identificación y servicios comunes',
    portada: 'sedes?|instrumentos|infraestructuras|servicios comunes|cl@ve|identificacion',
    claves: 'sedes? electronicas?|punto de acceso general|cl@ve|autofirma|@firma|red sara|notific@|dehu|dir3|port@firmas|carpeta ciudadana|\\bsir\\b|geiser|inside|archive|plataforma de intermediacion|apoder@|habilit@|directorio comun|nube sara|codigo seguro de verificacion|\\bcsv\\b',
    indicios: 'canales|autenticacion|identificacion|servicios comunes|administracion electronica|portal',
  },

  /* ---------- Bloque 2: Tecnología básica ---------- */
  B2T1: {
    nombre: 'Informática básica y arquitectura de ordenadores',
    portada: 'informatica basica|arquitectura de ordenadores|hardware',
    decisivas: 'funciones logicas',
    claves: 'hexadecimal|octal|binario\\b(?! )|(?:en|sistema|numero) binario|sistema decimal|\\b[kmgtpezy]ibi(?:byte|bit)\\w*|\\b(?:kilo|mega|giga|tera|peta|exa|zetta|yotta)(?:byte|bit)s?|nibbles?|\\b[kmgtpezy]ib\\b|unidad (?:aritmetico|de control|central)|\\balu\\b|\\bcpu\\b|memorias? (?:rom|ram|cache|principal|dinamica|estatica)|\\b[se]?dram\\b|\\bsram\\b|e?e?prom|registro de instruccion|contador de programa|ascii|ebcdic|unicode|utf-8|placa base|chipset|von neumann|harvard|\\bx?nor\\b|\\bnand\\b|puertas? logicas?|funciones logicas|complemento a|coma flotante|ancho de palabra|segmentacion|microinstruccion(?:es)?|risc|cisc',
    indicios: 'bits?|bytes?|computador(?:a|es)?|ordenador|memoria|instruccion(?:es)?|procesador|registros?|buses|bus|operandos?|almacenamiento|capacidad|xor|nube',
  },
  B2T2: {
    nombre: 'Periféricos y almacenamiento',
    portada: 'perifericos?|almacenamiento|conectividad',
    claves: 'perifericos?|impresoras?|escaner(?:es)?|teclados?|raton(?:es)?|monitor(?:es)?|pantallas?|\\busb\\b|thunderbolt|\\bm?sata\\b|\\bsas\\b|scsi|pci ?(?:e|express)?\\b|hdmi|displayport|firewire|\\bssds?\\b|\\bhdds?\\b|discos? duros?|nvme|m\\.2|digitalizacion|pixeles|\\bppp\\b|\\bdpi\\b|modelo de color|cmyk|\\brgb\\b|\\bhs[bvi]\\b|twain|\\bocr\\b|toner|inyeccion|3d|qwerty|dvorak|\\blto\\b|cd-rom|dvd|blu-?ray|oled|\\blcd\\b|\\btft\\b',
    indicios: '\\b[gmk]bps\\b|velocidad|transferencia|resolucion|interfa(?:z|ces)|dispositivos?|imagen(?:es)?|cintas?',
  },
  B2T3: {
    nombre: 'Estructuras de datos, algoritmos y ficheros',
    portada: 'estructuras? de datos|algoritmos|ficheros|tipos abstractos|tad',
    claves: 'estructuras? (?:dinamicas? )?de datos|tipos? abstractos?|\\btad\\b|arbol(?:es)?|\\bavl\\b|montic?ulos?|\\bheap\\b|grafos?|\\bpilas?\\b|\\bcolas?\\b|bicolas?|listas?|\\bhash\\b|colision|algoritmos? de (?:ordenacion|busqueda)|quicksort|mergesort|bubble ?sort|burbuja|ordenacion por|complejidad|\\bo\\(|preorden|inorden|postorden|\\bjson\\b|\\byaml\\b|organizacion (?:de ficheros|secuencial|indexada|directa)|jpe?g|\\bpng\\b|tiff|\\bgif\\b|\\bmp3\\b|compresion|huffman|opendocument|\\.od[tsp]\\b|\\bmime\\b|\\blifo\\b|\\bfifo\\b|diccionario|\\bmapa\\b',
    indicios: 'algoritmo|ficheros?|nodos?|array|conjunto|elementos|formatos?|recorrido|perdida|extension(?:es)?',
  },
  B2T4: {
    nombre: 'Sistemas operativos',
    portada: 'sistemas? operativos?|windows|linux|unix',
    claves: 'sistemas? operativos?|\\bunix\\b|linux|windows|android|\\bios\\b|macos|ubuntu|debian|chmod|chown|chgrp|\\bgrep\\b|\\bxargs\\b|\\bls\\b|\\bps\\b|\\btop\\b|\\bdf\\b|\\bdu\\b|\\bfind\\b|\\bfork\\b|sticky bit|\\buid\\b|\\bgid\\b|enlace simbolico|kernel|nucleo|ntfs|fat(?:16|32)|ext[234]|sistemas? de (?:ficheros|archivos)|planificacion|planificador|round robin|quantum|\\bsjf\\b|\\bfcfs\\b|\\bsrtf\\b|inanicion|interbloqueo|deadlock|semaforos?|seccion critica|swapping|paginacion|memoria virtual|gestion de memoria|administracion de memoria|registro de windows|hkey_\\w+|nslookup|ipconfig|powershell|\\bwsus\\b|directorios?',
    indicios: 'procesos?|comandos?|usuarios?|permisos|ficheros?|archivos?|paginas|/(?:etc|bin|var|home|root)\\b',
  },
  B2T5: {
    nombre: 'Sistemas gestores de bases de datos',
    portada: 'sgbd|gestores|gestion de bases de datos',
    claves: '\\bsgbd\\b|sistemas? (?:de gestion|gestor(?:es)?) de bases? de datos|gestor(?:es)? de bases? de datos|nosql|mongodb|cassandra|redis|couchdb|neo4j|dynamodb|clave-valor|oracle|mysql|mariadb|postgresql|sqlite|sql server|versant|\\bzope\\b|orientad[oa]s? a (?:objetos|documentos)|tablespace|redo ?log|datafile|ansi/(?:x3/)?sparc|reglas? de codd|\\bacid\\b|instantaneas?|rollback|diccionario de datos|vista materializada|motor de bases? de datos',
    indicios: 'bases? de datos|transaccion(?:es)?|indices?|fichero de (?:control|datos)|escalabilidad|escalado|servidor|gestor',
  },

  /* ---------- Bloque 3: Desarrollo de sistemas ---------- */
  B3T1: {
    nombre: 'Modelo entidad/relación',
    portada: '(?:modelo )?e/?r|entidad.relacion|modelado de datos',
    claves: 'entidad ?[-/] ?relacion|\\be/r\\b|diagrama entidad|modelado? de datos|modelo de datos|entidad(?:es)? (?:debil(?:es)?|fuertes?)|tipos? de correspondencia|cardinalidad(?:es)?|generalizacion|especializacion|agregacion|supertipos?|subtipos?|jerarquia|ocurrencias?|discriminante|multivaluado|relaciones debiles|modelo conceptual',
    indicios: 'entidad(?:es)?|atributos?|relacion(?:es)?|metrica|extendido|categorias?|derivado|1:n|n:m',
  },
  B3T2: {
    nombre: 'Diseño de bases de datos y normalización',
    portada: 'diseno(?: de)? (?:bd|bases?)|modelo relacional|normalizacion',
    // Pasar un diagrama E/R a tablas es diseño, aunque la pregunta hable del E/R.
    decisivas: 'transforma\\w*|al modelo (?:logico )?relacional',
    claves: 'normalizacion|normalizan|desnormaliza\\w*|forma normal|\\b[1-5]fn\\b|\\bfnbc\\b|boyce|dependencias? (?:funcional(?:es)?|transitivas?|parcial(?:es)?)|determina funcionalmente|modelo (?:logico )?relacional|modelo logico|modelo fisico|clave (?:ajena|foranea|candidata|alternativa|compuesta)|claves (?:ajenas|foraneas|candidatas)|integridad (?:referencial|de (?:la )?entidad|de dominio)|reglas? de integridad|algebra relacional|producto cartesiano|diseno (?:conceptual|logico|fisico)|diseno de (?:la )?bases? de datos|tuplas?|ansi/(?:x3/)?sparc|reglas? de codd|indices secundarios|independencia (?:logica|fisica)|dividido entre|esquema logico',
    indicios: 'clave primaria|bases? de datos(?: relacional(?:es)?)?|relacion(?:es)?|tablas?|dominio|atributos?|redundancia|1:1|1:n|n:m|indices',
  },
  B3T3: {
    nombre: 'Lenguajes de programación',
    portada: 'lenguajes? de programacion|programacion|algoritmia',
    claves: 'lenguajes? de programacion|recursiv\\w+|\\bfor ?\\(|\\bwhile ?\\(|\\bif ?\\(|system\\.out|printf|\\bint \\w+|\\blong \\w+|\\breturn\\b|\\+\\+|\\b[a-z] ?= ?-?\\d+\\b|--(?=\\w|;|$)|funcional puro|se imprime por pantalla|expresion se evalue|bucles?|paso (?:de parametros|por (?:valor|referencia))|punteros?|compilador|interprete|variables? (?:locales|globales)|pseudocodigo',
    indicios: 'codigo|funcion|instruccion|ejecuta|parametros?|variable|lenguajes?|valor',
  },
  B3T4: {
    nombre: 'SQL',
    portada: 'sql|interrogacion|consulta',
    claves: '\\bsql\\b(?! server)|\\bselect\\b|\\binsert\\b|\\bupdate\\b|\\bdelete\\b|create table|alter table|drop table|group by|order by|\\bhaving\\b|\\bwhere\\b|\\bjoin\\b|\\bgrant\\b|\\brevoke\\b|\\bdistinct\\b|\\blike\\b|\\bunion select\\b|\\bd[mcd]l\\b|triggers?|disparador(?:es)?|procedimientos? almacenados?|cursor(?:es)?|foreign key|primary key|constraints?|lenguaje de (?:manipulacion|definicion|control)',
    indicios: 'sentencias?|consultas?|clausulas?|tablas?|filas|columnas?|registros?',
  },
  B3T5: {
    nombre: 'Orientación a objetos, patrones y UML',
    portada: 'poo|orientad[oa] a objetos|objetos|uml|patrones',
    claves: '\\buml\\b|patron(?:es)? de diseno|es el patron|patron(?:es)?|singleton|adapter|facade|composite|decorator|observer|visitor|factory|programacion orientada a objetos|lenguajes orientados a objetos|polimorfismo|herencia|encapsula\\w+|sobrecarga|sobrescritura|diagramas? de (?:clases|secuencia|componentes|despliegue|estados?|casos de uso|actividad(?:es)?|comunicacion|maquinas? de estados?|comportamiento)|clases? abstractas?|cohesion|acoplamiento|solid',
    indicios: 'clases?|metodos?|objetos?|instancia|interfaz|mensajes?|abstraccion',
  },
  B3T6: {
    nombre: 'Java EE/Jakarta EE y .NET',
    portada: 'java|jakarta|j2ee|\\.?net',
    claves: 'java ?ee|jakarta|j2ee|\\bejbs?\\b|servlets?|\\bjsp\\b|\\bjsf\\b|\\bjpa\\b|\\bjdbc\\b|\\bjndi\\b|\\bjms\\b|\\bjvm\\b|\\bjdk\\b|hibernate|spring|tomcat|wildfly|asp\\.net|\\.net\\b|\\bc#|\\bclr\\b|\\bcil\\b|\\bado\\.net|entity framework|linq|\\bwpf\\b|maven|\\.war\\b|\\.ear\\b|javabeans?',
    indicios: 'java|contenedor(?:es)?|persistencia|anotacion(?:es)?|framework|servidor de aplicaciones',
  },
  B3T7: {
    nombre: 'Arquitecturas cliente/servidor y servicios web',
    portada: 'cliente.servidor|multicapa|arquitecturas?|servicios web',
    claves: 'cliente ?[-/] ?servidor|multicapa|(?:tres|n|dos) capas|servicios? web|\\bsoap\\b|\\brest(?:ful)?\\b|\\bwsdl\\b|\\buddi\\b|\\bsoa\\b|\\besb\\b|ws-\\w+|\\bgraphql\\b|\\bgrpc\\b|\\bcorba\\b|\\brmi\\b|middleware|\\bbpel\\b|openapi|swagger|\\bmvc\\b',
    indicios: 'cliente|servidor|capas?|arquitectura|servicios?|\\bapi\\b',
  },
  B3T8: {
    nombre: 'Aplicaciones web',
    portada: 'web|html|xml|javascript|front.?end|script',
    claves: '\\bhtml ?5?\\b|\\bcss ?3?\\b|\\bxml\\b|\\bxsl\\w*|\\bxpath\\b|\\bxquery\\b|\\bdtd\\b|xml schema|\\bxsd\\b|\\bsvg\\b|javascript|ecmascript|typescript|\\bphp\\b|\\bjquery\\b|\\breact\\b|angular|\\bvue\\b|node\\.?js|\\bajax\\b|\\bdom\\b|navegador(?:es)?|front-?end|back-?end|etiquetas?|<\\/?\\w+[^>]*>|responsive|\\bsass\\b|\\bpython\\b|\\bperl\\b',
    indicios: 'paginas? web|web|script|formularios?|selector(?:es)?|elemento|hojas? de estilo',
  },
  B3T9: {
    nombre: 'Accesibilidad, usabilidad y desarrollo seguro',
    portada: 'accesibilidad|usabilidad|diseno universal|desarrollo seguro',
    claves: 'accesibilidad|usabilidad|\\bwcag\\b|\\bwai(?:-aria)?\\b|\\baria\\b|1112/2018|une.en 301|301 ?549|diseno universal|nivel(?:es)? (?:a|aa|aaa)\\b|perceptible|pauta|criterios? de (?:conformidad|exito)|\\bowasp\\b|inyeccion (?:de )?sql|\\bxss\\b|cross-site|\\bcsrf\\b|heuristicas?|nielsen',
    indicios: 'accesibles?|discapacidad|contraste|confidencialidad|disponibilidad|usuario final',
  },
  B3T10: {
    nombre: 'Repositorios, metodologías y pruebas',
    portada: 'repositorios?|metodologias?|pruebas|control de versiones|git',
    claves: '\\bgit\\w*\\b|subversion|\\bsvn\\b|\\bcvs\\b|mercurial|control de versiones|repositorios?|\\bcommit\\b(?!;)|\\bmerge\\b|\\bpull\\b|\\bbranch\\b|scrum|kanban|agil(?:es)?|\\bsprint\\b|extreme programming|metodologias? de desarrollo|ciclo de vida|en cascada|en espiral|pruebas? (?:unitarias?|de (?:integracion|sistema|aceptacion|regresion|caja|carga|estres|humo))|caja (?:blanca|negra)|junit|selenium|jenkins|sonarqube|integracion continua|devops|\\bcase\\b|\\bjira\\b',
    indicios: 'pruebas?|versiones|metrica|metodologias?|desarrollo|documentacion',
  },

  /* ---------- Bloque 4: Sistemas y comunicaciones ---------- */
  B4T1: {
    nombre: 'Administración del sistema operativo',
    portada: 'administracion (?:del? )?(?:sistemas? operativos?|ssoo|so)|software de base',
    claves: 'active directory|directorio activo|\\bgpos?\\b|directivas? de grupo|\\bldap\\b|systemctl|systemd|\\bcron(?:tab)?\\b|\\bapt(?:-get)?\\b|\\byum\\b|\\bdnf\\b|\\brpm\\b|\\bdpkg\\b|\\bfstab\\b|\\bmount\\b|runlevel|niveles? de ejecucion|gestor de arranque|\\bgrub\\b|\\buefi\\b|visor de eventos|\\bmmc\\b|\\bsfc\\b|\\bdism\\b|chkdsk|diskpart|useradd|usermod|passwd|/etc/(?:shadow|passwd|group)|windows server|parches|\\bsccm\\b|intune',
    indicios: 'sistemas? operativos?|windows|linux|administrador|servicios?|actualizacion(?:es)?|usuarios?|comando|dominio',
  },
  B4T2: {
    nombre: 'Administración de bases de datos, copias y virtualización',
    portada: 'administracion (?:de )?(?:bd|bases?)|backups?|virtualizacion|copias? de seguridad|almacenamiento',
    claves: 'backups?|copias? de (?:seguridad|respaldo)|copia (?:incremental|diferencial|completa)|\\braid ?\\d*\\b|\\bnas\\b|\\bsan\\b|\\bdas\\b|iscsi|fibre channel|fcoe|virtualiza\\w+|hipervisor(?:es)?|vmware|hyper-v|\\bkvm\\b|\\bxen\\b|virtualbox|citrix|\\bvdi\\b|maquinas? virtual(?:es)?|\\brpo\\b|\\brto\\b|deduplicacion|\\bdba\\b|administrador de (?:la )?bases? de datos|\\brman\\b|3-2-1|\\blun\\b',
    indicios: 'recuperacion|almacenamiento|bases? de datos|cintas?|discos?|restaura\\w+',
  },
  B4T3: {
    nombre: 'Correo electrónico y contenedores',
    portada: 'correo|contenedores|microservicios|docker',
    claves: '\\bsmtps?\\b|\\bpop3?s?\\b|\\bimaps?\\b|correo electronico|\\bmx\\b|\\bspf\\b|\\bdkim\\b|\\bdmarc\\b|postfix|sendmail|exchange|dovecot|\\bmua\\b|\\bmta\\b|\\bmda\\b|\\bmime\\b|docker\\w*|kubernetes|kubectl|\\bpods?\\b|\\bhelm\\b|podman|openshift|contenedor(?:es)?|microservicios?|orquesta\\w+',
    indicios: 'correos?|buzon(?:es)?|mensajes?|imagen(?:es)?|cabeceras?|servidor',
  },
  B4T4: {
    nombre: 'Administración de redes locales',
    portada: 'administracion (?:de )?redes|gestion de red|monitorizacion',
    claves: '\\bsnmp\\w*|\\bmibs?\\b|\\boid\\b|\\brmon\\b|netflow|wireshark|tcpdump|nagios|zabbix|monitorizacion|control de trafico|calidad de servicio|\\bqos\\b|\\bsyslog\\b|\\bcacti\\b|\\bntop\\b|gestion de (?:red|usuarios|dispositivos)|\\btraps?\\b|port mirroring|sniffer',
    indicios: 'redes|red|agente|gestor|trafico|dispositivos?|usuarios',
  },
  B4T5: {
    nombre: 'Seguridad de los sistemas de información',
    portada: 'seguridad(?: de los sistemas| informatica| ssii)?|criptografia|cpd',
    claves: 'criptogra\\w+|cifrado|\\baes\\b|\\brsa\\b|\\b3?des\\b|\\bsha-?\\d*\\b|\\bmd5\\b|diffie|clave (?:publica|privada)|simetric[oa]s?|asimetric[oa]s?|firma digital|\\bx\\.?509\\b|\\bpki\\b|autoridad de certificacion|malware|ransomware|troyano|phishing|virus|gusano|spyware|rootkit|\\bcpd\\b|\\btier\\b|sala tecnica|falso suelo|\\bsai\\b|vulnerabilidad(?:es)?|amenazas?|magerit|\\bpilar\\b|ccn|27001|\\bitil\\b|control remoto|gestion de incidencias|tickets?|seguridad (?:fisica|logica)|denegacion de servicio|ddos|ingenieria social|\\bsiem\\b',
    indicios: 'seguridad|ataques?|claves?|certificados?|riesgos?|incidencias?|autenticacion|integridad',
  },
  B4T6: {
    nombre: 'Comunicaciones y medios de transmisión',
    portada: 'comunicaciones|medios de transmision|redes de comunicaciones|moviles|inalambricas',
    claves: 'fibra optica|monomodo|multimodo|par trenzado|coaxial|\\b[usf]/?[uf]?tp\\b|\\brj-?45\\b|cable\\w* (?:de )?categoria|medios? de transmision|modulacion|multiplexacion|(?:semi|half|full)[- ]?duplex|simplex|conmutacion de (?:circuitos|paquetes|celdas)|\\batm\\b|frame relay|\\bmpls\\b|\\b(?:rdsi|adsl|ftth|gpon|hfc)\\b|\\b[2-6]g\\b|\\blte\\b|\\bgsm\\b|\\bumts\\b|bluetooth|\\bnfc\\b|zigbee|satelite|ancho de banda|atenuacion|\\bdce\\b|\\bdte\\b|modem|\\bsdh\\b|repetidor(?:es)?|\\brfid\\b|nyquist|shannon',
    indicios: 'redes|senal(?:es)?|transmision|frecuencias?|inalambric[oa]s?|moviles|velocidad|banda',
  },
  B4T7: {
    nombre: 'TCP/IP y modelo OSI',
    portada: 'tcp/?ip|osi',
    claves: '\\btcp\\b|\\budp\\b|\\bipv?[46]?\\b|\\bosi\\b|mascaras? (?:de (?:sub)?red)?|subred(?:es)?|direccion(?:es)? ip|\\bcidr\\b|/\\d\\d\\b|\\bicmp(?:v6)?\\b|\\barp\\b|\\bdhcp\\w*|\\bdns\\b|\\bnat\\b|\\bospf\\b|\\bbgp\\b|\\brip\\b|\\beigrp\\b|encaminamiento|enrutamiento|capa de (?:red|transporte|enlace|sesion|presentacion|aplicacion|fisica)|nivel de (?:red|transporte|enlace)|puertos? \\d+|puertos? (?:tcp|udp|bien conocidos)|segmento|datagrama|three-way|\\bttl\\b|\\btelnet\\b|\\bftp\\b|\\btftp\\b|\\bntp\\b|\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b',
    indicios: 'protocolos?|puertos?|cabecera|paquetes?|capas?|red|broadcast|multicast|unicast',
  },
  B4T8: {
    nombre: 'Internet, HTTP y TLS',
    portada: 'internet|https?|ssl|tls',
    claves: '\\bhttps?(?:/\\d(?:\\.\\d)?)?\\b(?!:)|\\bssl\\b|\\btls\\b|codigos? de (?:estado|respuesta)|metodos? (?:get|post|put|http)|\\bget\\b|\\bpost\\b|cookies?|\\burls?\\b|\\buris?\\b|\\burn\\b|\\bicann\\b|\\biana\\b|\\bw3c\\b|\\bietf\\b|\\brfc\\b|arpanet|world wide web|\\bhsts\\b|\\bquic\\b|\\bisp\\b|punto neutro|dominios? de (?:primer|segundo) nivel|\\btld\\b',
    indicios: 'internet|web|cabeceras?|navegador|peticion|protocolos?|dominios?',
  },
  B4T9: {
    nombre: 'Seguridad perimetral y VPN',
    portada: 'seguridad (?:en |y proteccion en )?(?:redes|perimetral)|vpn|firewall|cortafuegos',
    claves: '\\bvpns?\\b|ipsec|cortafuegos|firewalls?|iptables|nftables|\\bdmz\\b|zona desmilitarizada|\\b[in]?ids\\b|\\b[in]?ips\\b|\\bwaf\\b|\\butm\\b|proxy inverso|bastion|honeypots?|\\bl2tp\\b|\\bpptp\\b|openvpn|wireguard|\\bike(?:v2)?\\b|\\bssh\\b|\\bradius\\b|\\btacacs\\+?|\\bkerberos\\b|802\\.1x|\\bnac\\b|\\bedr\\b|perimetral|acceso remoto|\\bah\\b|\\besp\\b|zero trust|antivirus',
    indicios: 'seguridad|proxy|tunel(?:es)?|red(?:es)?|autenticacion|ataques?|filtrado',
  },
  B4T10: {
    nombre: 'Redes locales',
    portada: 'redes (?:de area )?locales|lan|ethernet|topologias?',
    claves: '\\b[vw]?lans?\\b|ethernet|802\\.(?:1[qdws]|3\\w*|11\\w*|2|5)|\\d+base-?\\w+|csma/c[da]|token ring|\\bfddi\\b|wi-?fi ?\\d?|\\bwpa\\d?\\b|\\bwep\\b|\\bssid\\b|\\bswitch(?:es)?\\b|conmutador(?:es)?|\\bhubs?\\b|concentrador(?:es)?|puentes?|bridge|router(?:s)?|encaminador(?:es)?|topologias?|spanning tree|\\br?stp\\b|direccion(?:es)? mac|\\bmac\\b|\\bllc\\b|punto de acceso|cableado estructurado|\\btrunk\\b|\\blacp\\b|area local',
    indicios: 'redes|red|estrella|anillo|malla|trama|tramas|dispositivos?|inalambric[oa]s?',
  },
};

// El artículo citado dice por sí solo de qué título de la Constitución se trata.
const ARTICULOS_CE = [
  [53, 'B1T1'], [54, 'B1T2'], [65, 'B1T1'], [96, 'B1T2'], [116, 'B1T3'], [158, null], [165, 'B1T2'],
];

const PUNTOS = { decisivas: 5, claves: 3, indicios: 1 };
const PESO_ENUNCIADO = 2;
const PUNTOS_ARTICULO = 8;

const sinTildes = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const PATRONES = Object.fromEntries(Object.entries(TEMAS).map(([id, tema]) => [id, {
  portada: new RegExp(`(?:^|[^a-z])(?:${tema.portada})(?![a-z])`),
  ...Object.fromEntries(Object.keys(PUNTOS).filter((tipo) => tema[tipo])
    .map((tipo) => [tipo, new RegExp(`(?<![a-z])(?:${tema[tipo]})(?![a-z])`, 'g')])),
}]));

/**
 * Lee la lista de temas de la portada: «B1T1 CE», «B3T2 DISEÑO BD»…
 *
 * @param {object[][]} paginas líneas de cada página (ver lector-pdf.js)
 * @returns {{id: string, nombre: string}[]} vacía si el PDF no trae esa lista
 */
export function temasDePortada(paginas) {
  const encontrados = new Map();
  for (const { texto = '' } of paginas[0] ?? []) {
    for (const [, bloque, numero, titulo] of texto.matchAll(/\bB(\d)\s*T(\d{1,2})\b[\s.:\-–]*([^\t]*?)(?=\s*\bB\d\s*T\d|\t|$)/g)) {
      const codigo = `B${bloque}T${Number(numero)}`;
      const id = reconocerTema(codigo, sinTildes(titulo));
      if (!encontrados.has(id)) encontrados.set(id, { id, nombre: `${codigo} ${TEMAS[id]?.nombre ?? titulo}` });
    }
  }
  return [...encontrados.values()];
}

/** Manda el título; el número solo decide si el título no aclara cuál es. */
function reconocerTema(codigo, titulo) {
  const delBloque = Object.keys(TEMAS).filter((id) => id.startsWith(codigo.slice(0, 3)) && PATRONES[id].portada.test(titulo));
  if (delBloque.includes(codigo) || !delBloque.length) return codigo;
  return delBloque.length === 1 ? delBloque[0] : codigo;
}

/** Puntos de una pregunta en un tema. Cada término cuenta una vez, aunque se repita. */
function puntuar(id, enunciado, opciones) {
  const patrones = PATRONES[id];
  if (!patrones) return 0;
  let puntos = 0;
  for (const tipo of Object.keys(PUNTOS)) {
    if (!patrones[tipo]) continue;
    const enElEnunciado = new Set(enunciado.match(patrones[tipo]));
    const soloEnOpciones = new Set((opciones.match(patrones[tipo]) ?? []).filter((t) => !enElEnunciado.has(t)));
    puntos += PUNTOS[tipo] * (enElEnunciado.size * PESO_ENUNCIADO + soloEnOpciones.size);
  }
  return puntos;
}

function temaDelArticulo(enunciado) {
  if (!/constitucion/.test(enunciado) || /estatuto basico|trebep|ley \d+\//.test(enunciado)) return null;
  const articulo = Number(enunciado.match(/\bart(?:iculo|\.)\s*(\d{1,3})/)?.[1]);
  return ARTICULOS_CE.find(([hasta]) => articulo <= hasta)?.[1] ?? null;
}

/**
 * Propone un tema para una pregunta.
 *
 * @param {{enunciado: string, opciones: string[]}} pregunta
 * @param {{id: string, nombre: string}[]} temas entre los que elegir
 * @returns {{tema: string, dudoso: boolean} | null} null si ningún término coincide
 */
export function clasificar(pregunta, temas) {
  const enunciado = sinTildes(pregunta.enunciado);
  const opciones = sinTildes(pregunta.opciones.join('\n'));
  const porArticulo = temaDelArticulo(enunciado);

  const [primero, segundo] = temas
    .map(({ id, nombre }) => ({ nombre, puntos: puntuar(id, enunciado, opciones) + (id === porArticulo ? PUNTOS_ARTICULO : 0) }))
    .sort((a, b) => b.puntos - a.puntos);

  if (!primero?.puntos) return null;
  const ventaja = primero.puntos - (segundo?.puntos ?? 0);
  return { tema: primero.nombre, dudoso: ventaja < 3 || ventaja < primero.puntos * 0.2 };
}
