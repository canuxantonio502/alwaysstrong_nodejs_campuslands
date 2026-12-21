-- Datos sintéticos para probar la aplicación. Ninguna persona, teléfono ni correo es real.
-- Pensado para una base recién creada con sql/ddl.sql: los IDs van fijos para que las
-- relaciones coincidan. Si se corre dos veces, MySQL rechaza los IDs repetidos y, como todo
-- va en una transacción, no queda nada a medias.
--
-- Las reglas de la app se respetan: fecha_fin = fecha_inicio + duración del plan,
-- los ingresos llevan cliente y contrato (del mismo cliente), los egresos no, y el
-- contrato cancelado conserva sus seguimientos (cancelar solo cambia el estado).

-- El archivo está en UTF-8. Sin esto, la consola mysql de Windows lo lee como cp850
-- y guarda «MarÃ­a» en lugar de «María».
SET NAMES utf8mb4;

USE always_strong;

START TRANSACTION;

INSERT INTO clientes (id_cliente, nombre, telefono, correo, fecha_ingreso, estado) VALUES
    (1, 'María José López', '55123456', 'mariajose.lopez@example.com', '2026-08-03', 'activo'),
    (2, 'Carlos Enrique Pérez', '44871203', 'carlos.perez@example.com', '2026-09-07', 'activo'),
    (3, 'Ana Lucía Morales', '33019876', 'ana.morales@example.com', '2026-10-05', 'activo'),
    (4, 'José Fernando Cifuentes', '57702145', 'jose.cifuentes@example.com', '2026-12-07', 'activo'),
    (5, 'Sofía Alejandra Ramírez', '42256789', 'sofia.ramirez@example.com', '2026-06-15', 'inactivo');

INSERT INTO planes_entrenamiento (id_plan, nombre, duracion_semanas, metas_fisicas, nivel, precio_base) VALUES
    (1, 'Iniciación Funcional', 8, 'Crear el hábito, técnica básica y resistencia general', 'principiante', 350.00),
    (2, 'Fuerza Intermedia', 12, 'Ganar fuerza en los básicos y reducir grasa corporal', 'intermedio', 500.00),
    (3, 'Espartano', 16, 'Esculpido y definición muscular', 'avanzado', 750.00),
    (4, 'Movilidad y Postura', 6, 'Mejorar la movilidad y corregir la postura', 'principiante', 275.00);

-- condiciones sigue el formato de ContratoFactory: '<plan> - Nivel <nivel>'
INSERT INTO contratos (id_contrato, id_cliente, id_plan, condiciones, precio, fecha_inicio, fecha_fin, estado) VALUES
    (1, 1, 2, 'Fuerza Intermedia - Nivel intermedio', 500.00, '2026-11-02', '2027-01-25', 'activo'),
    (2, 2, 1, 'Iniciación Funcional - Nivel principiante', 350.00, '2026-11-09', '2027-01-04', 'activo'),
    (3, 3, 3, 'Espartano - Nivel avanzado', 750.00, '2026-10-05', '2027-01-25', 'activo'),
    (4, 4, 4, 'Movilidad y Postura - Nivel principiante', 275.00, '2026-12-07', '2027-01-18', 'activo'),
    (5, 5, 1, 'Iniciación Funcional - Nivel principiante', 350.00, '2026-06-15', '2026-08-10', 'finalizado'),
    (6, 1, 4, 'Movilidad y Postura - Nivel principiante', 275.00, '2026-08-03', '2026-09-14', 'finalizado'),
    (7, 2, 2, 'Fuerza Intermedia - Nivel intermedio', 500.00, '2026-09-07', '2026-11-30', 'cancelado');

INSERT INTO seguimientos (id_seguimiento, id_contrato, fecha, peso, grasa_corporal, medidas, foto_url, comentarios) VALUES
    (1, 1, '2026-11-02', 68.40, 27.50, 'Cintura 78 cm, cadera 98 cm', NULL, 'Medición inicial del plan.'),
    (2, 1, '2026-11-09', 67.90, 27.10, 'Cintura 77 cm, cadera 98 cm', NULL, 'Buena técnica en sentadilla.'),
    (3, 1, '2026-11-16', 67.50, 26.80, 'Cintura 77 cm, cadera 97 cm', NULL, 'Subió la carga en peso muerto.'),
    (4, 1, '2026-11-23', 67.20, 26.40, 'Cintura 76 cm, cadera 97 cm', 'https://example.com/fotos/cliente1-semana4.jpg', 'Constante con la dieta.'),
    (5, 1, '2026-11-30', 66.80, 26.00, 'Cintura 76 cm, cadera 96 cm', NULL, '2026-11-30 cumplió todas las sesiones del mes.'),
    (6, 2, '2026-11-09', 95.00, 31.20, 'Cintura 104 cm', NULL, 'Medición inicial; molestia leve en la rodilla derecha.'),
    (7, 2, '2026-11-23', 94.10, 30.60, 'Cintura 102 cm', NULL, 'La rodilla ya no molesta.'),
    (8, 3, '2026-10-05', 82.30, 21.00, 'Brazo 36 cm, pecho 104 cm', NULL, 'Medición inicial del plan avanzado.'),
    (9, 3, '2026-10-19', 81.60, 20.40, 'Brazo 36 cm, pecho 105 cm', NULL, 'Mejoró la resistencia en circuito.'),
    (10, 3, '2026-11-02', 80.90, 19.80, 'Brazo 37 cm, pecho 105 cm', NULL, 'Sin novedades.'),
    (11, 3, '2026-11-16', 80.10, 19.10, 'Brazo 37 cm, pecho 106 cm', 'https://example.com/fotos/cliente3-semana7.jpg', 'Buen avance en definición.'),
    (12, 4, '2026-12-07', 74.50, 24.00, 'Cintura 85 cm', NULL, 'Medición inicial; trabaja desde casa y pasa mucho tiempo sentado.'),
    (13, 7, '2026-09-07', 96.20, 32.00, 'Cintura 106 cm', NULL, 'Medición inicial del plan de fuerza.'),
    (14, 7, '2026-09-21', 95.80, 31.70, 'Cintura 105 cm', NULL, 'Canceló por viaje de trabajo; retomó después con el plan de iniciación.');

-- El plan 3 no tiene fecha de fin: sirve para probar planes abiertos.
INSERT INTO planes_nutricionales (id_plan_nutricional, id_contrato, fecha_inicio, fecha_fin) VALUES
    (1, 1, '2026-11-02', '2027-01-25'),
    (2, 3, '2026-10-05', '2027-01-25'),
    (3, 2, '2026-11-09', NULL);

INSERT INTO alimentos_dia (id_alimento, id_plan_nutricional, fecha, nombre_alimento, calorias) VALUES
    (1, 1, '2026-11-16', 'Avena con leche y banano', 320.00),
    (2, 1, '2026-11-16', 'Pollo a la plancha con arroz', 540.00),
    (3, 1, '2026-11-16', 'Frijoles negros con 3 tortillas de maíz', 410.00),
    (4, 1, '2026-11-17', 'Huevos revueltos con tomate', 280.00),
    (5, 1, '2026-11-17', 'Ensalada de pollo con aguacate', 480.00),
    (6, 1, '2026-11-17', 'Yogur natural con granola', 230.00),
    (7, 1, '2026-11-18', 'Avena con leche y banano', 320.00),
    (8, 1, '2026-11-18', 'Pescado al horno con verduras', 450.00),
    (9, 2, '2026-11-02', 'Claras de huevo con espinaca', 210.00),
    (10, 2, '2026-11-02', 'Lomito a la plancha con camote', 620.00),
    (11, 2, '2026-11-03', 'Batido de proteína con avena', 380.00),
    (12, 3, '2026-11-09', 'Frijoles colados con plátano cocido', 390.00);

INSERT INTO movimientos_financieros (id_movimiento, id_cliente, id_contrato, tipo, categoria, monto, fecha) VALUES
    (1, 5, 5, 'ingreso', 'pago de contrato', 350.00, '2026-06-15'),
    (2, 1, 6, 'ingreso', 'pago de contrato', 275.00, '2026-08-03'),
    (3, 2, 7, 'ingreso', 'pago de contrato', 500.00, '2026-09-07'),
    (4, 3, 3, 'ingreso', 'pago de contrato', 750.00, '2026-10-05'),
    (5, 1, 1, 'ingreso', 'pago de contrato', 500.00, '2026-11-02'),
    (6, 2, 2, 'ingreso', 'pago de contrato', 350.00, '2026-11-09'),
    (7, 3, 3, 'ingreso', 'sesión individual', 75.00, '2026-11-20'),
    (8, 4, 4, 'ingreso', 'pago de contrato', 275.00, '2026-12-07'),
    (9, NULL, NULL, 'egreso', 'renta del local', 3500.00, '2026-11-01'),
    (10, NULL, NULL, 'egreso', 'servicios (luz y agua)', 620.50, '2026-11-05'),
    (11, NULL, NULL, 'egreso', 'suplementos', 980.00, '2026-11-12'),
    (12, NULL, NULL, 'egreso', 'renta del local', 3500.00, '2026-12-01'),
    (13, NULL, NULL, 'egreso', 'mantenimiento de equipo', 450.00, '2026-12-03');

COMMIT;
