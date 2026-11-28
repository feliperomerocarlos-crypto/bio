-- Ejecutar en la base de BioVolt con una cuenta de migraciones.
-- Las órdenes planificadas no modifican registros contables de mantenimiento.
CREATE TABLE IF NOT EXISTS ayuda_ordenes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  clave CHAR(36) NOT NULL UNIQUE,
  equipo INT NOT NULL,
  ticket INT NULL,
  tipo VARCHAR(12) NOT NULL,
  fecha DATE NOT NULL,
  responsable VARCHAR(80) NOT NULL,
  tarea VARCHAR(500) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Programada',
  resultado VARCHAR(500) NOT NULL DEFAULT '',
  inicio DATETIME(3) NULL, cierre DATETIME(3) NULL,
  INDEX orden_ticket(ticket,id), INDEX orden_equipo(equipo,fecha)
);
CREATE TABLE IF NOT EXISTS ayuda_alertas (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  repo VARCHAR(160) NOT NULL, numero INT NOT NULL,
  paquete VARCHAR(200) NOT NULL, gravedad VARCHAR(12) NOT NULL,
  estado_github VARCHAR(40) NOT NULL, actualizado_ms BIGINT NOT NULL,
  responsable VARCHAR(80) NOT NULL DEFAULT '',
  impacto VARCHAR(500) NOT NULL DEFAULT '',
  verificacion VARCHAR(500) NOT NULL DEFAULT '', cierre DATETIME(3) NULL,
  revision INT NOT NULL DEFAULT 1,
  UNIQUE KEY alerta_origen(repo,numero)
);
