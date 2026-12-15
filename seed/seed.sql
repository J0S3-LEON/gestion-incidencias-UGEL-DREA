-- Datos de ejemplo mínimos (las 11 provincias de Ayacucho tienen UGEL). Ampliar en la fase de datos.
INSERT INTO ugel (codigo, nombre, provincia) VALUES
 ('UGEL-HUAMANGA','UGEL Huamanga','Huamanga'),
 ('UGEL-HUANTA','UGEL Huanta','Huanta'),
 ('UGEL-LA-MAR','UGEL La Mar','La Mar'),
 ('UGEL-CANGALLO','UGEL Cangallo','Cangallo'),
 ('UGEL-LUCANAS','UGEL Lucanas','Lucanas'),
 ('UGEL-PARINACOCHAS','UGEL Parinacochas','Parinacochas'),
 ('UGEL-SUCRE','UGEL Sucre','Sucre'),
 ('UGEL-VILCAS','UGEL Vilcas Huamán','Vilcas Huamán'),
 ('UGEL-VICTOR-FAJARDO','UGEL Víctor Fajardo','Víctor Fajardo'),
 ('UGEL-HUANCASANCOS','UGEL Huanca Sancos','Huanca Sancos'),
 ('UGEL-PAUCAR','UGEL Paucar del Sara Sara','Paucar del Sara Sara');

INSERT INTO area (nombre) VALUES ('Gestión Pedagógica'),('Gestión Institucional'),('Administración'),('Asesoría Jurídica'),('Infraestructura');

INSERT INTO servicio (nombre, plazo_dias, area_id) VALUES
 ('Constancia de trabajo', 5, 3),
 ('Asistencia técnica pedagógica', 15, 1),
 ('Reporte de infraestructura dañada', 10, 5),
 ('Consulta sobre normativa', 7, 4);
