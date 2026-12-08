-- Datos de prueba — Mapa UMSS
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de schema.sql
--
-- Inserta facultades con coordenadas GPS aproximadas dentro del campus de la UMSS
-- (Cochabamba, Bolivia). Son ubicaciones de referencia: el admin puede ajustarlas
-- arrastrando el pin de cada facultad en el mapa real desde el panel de administración.

DELETE FROM facultades;

INSERT INTO facultades (nombre, detalles, latitud, longitud) VALUES
(
  'Facultad de Humanidades y Ciencias de la Educación',
  'Edificio académico en sector norte del campus. Secretaría: planta baja. Horario de atención: Lun–Vie 8:00–17:00.',
  -17.3915,
  -66.1465
),
(
  'Facultad de Ciencias Económicas y Empresariales',
  'Ubicada cerca del acceso principal. Decanato y aulas del área económica. Consultas: decanato@umss.edu (ejemplo).',
  -17.3928,
  -66.1460
),
(
  'Facultad de Odontología',
  'Facultad especializada en salud bucal. Clínicas y laboratorios en el bloque central-este del campus.',
  -17.3930,
  -66.1440
),
(
  'Facultad de Ciencias y Tecnología',
  'Laboratorios de física, química e ingeniería. Edificio multiacadémico en zona central del campus.',
  -17.3936,
  -66.1452
),
(
  'Facultad de Arquitectura y Ciencias del Hábitat',
  'Talleres de diseño y aulas de arquitectura. Sector sur-centro del campus universitario.',
  -17.3945,
  -66.1448
),
(
  'Comedor Universitario',
  'Servicio de alimentación para estudiantes y personal. Horario: Lun–Sáb 7:00–20:00.',
  -17.3948,
  -66.1445
),
(
  'Complejo Deportivo UMSS',
  'Canchas, pista de atletismo y gimnasio. Acceso por el sector este del campus.',
  -17.3925,
  -66.1420
);

-- Verificar
SELECT id, nombre, latitud, longitud FROM facultades ORDER BY nombre;
