-- Amplía clientes.telefono de 11 a 15 caracteres, el máximo que acepta la aplicación.
-- Solo para bases creadas antes de este cambio: ddl.sql no modifica tablas que ya existen.
-- No recorta ni borra teléfonos guardados, y se puede correr más de una vez.
USE always_strong;

ALTER TABLE clientes MODIFY telefono VARCHAR(15);
