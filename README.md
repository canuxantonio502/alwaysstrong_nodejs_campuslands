# AlwayStrong Gym Management - NodeJS

Aplicación de línea de comandos (CLI) desarrollada en **Node.js** para que un entrenador personal o gimnasio gestione de forma integral a sus clientes: planes de entrenamiento, contratos, seguimiento físico, nutrición y finanzas. Construida aplicando Programación Orientada a Objetos, principios SOLID y patrones de diseño, con persistencia real en **MySQL** mediante transacciones.

> Proyecto individual — CampusLands, Ruta NodeJS, Guatemala 2026.

---

## Tabla de contenido

- [Descripción del proyecto](#descripción-del-proyecto)
- [Tecnologías y librerías](#tecnologías-y-librerías)
- [Instrucciones de instalación y uso](#instrucciones-de-instalación-y-uso)
- [Desarrollo](#desarrollo)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Principios SOLID aplicados](#principios-solid-aplicados)
- [Patrones de diseño usados y dónde](#patrones-de-diseño-usados-y-dónde)
- [Consideraciones técnicas](#consideraciones-técnicas)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Planeación SCRUM](#planeación-scrum)
- [Video de presentación](#video-de-presentación)
- [Autores](#autores)

---

## Descripción del proyecto

Always-Strong resuelve la falta de un sistema centralizado para gestionar la operación de un gimnasio. Permite:

- **Clientes**: crear, buscar por ID, listar, actualizar y eliminar. Un cliente puede tener uno o varios planes, cada uno con su contrato.
- **Planes de entrenamiento**: crear con nombre, duración, metas físicas, nivel (principiante, intermedio, avanzado) y precio base; asignar a un cliente, buscar, listar, actualizar y eliminar.
- **Contratos**: se generan **automáticamente** al asignar un plan a un cliente (condiciones, precio y fechas de inicio y fin calculadas con `dayjs`). Después se pueden buscar, listar, cancelar, o actualizar su fecha de fin y su estado (activo, renovado, cancelado, finalizado).
- **Seguimiento físico**: registro de peso, grasa corporal, medidas, enlace a fotos y comentarios en contratos activos; visualización cronológica por contrato; eliminación de registros.
- **Nutrición**: planes de alimentación por contrato, registro de alimentos por día con calorías, y reporte de calorías por día con su promedio en el rango de fechas que se indique.
- **Finanzas**: registro de ingresos y egresos, listado de movimientos, y balance por cliente o por rango de fechas. Un ingreso se liga a un contrato del mismo cliente.
- **Exportar progreso**: guarda en `/exports` un archivo JSON con los contratos, avances físicos y nutrición de un cliente, buscándolo por ID o por nombre.
- **Backup (Copia de seguridad)**: exportación completa o selectiva de las tablas del sistema en formato JSON, con fecha y hora en el nombre del archivo, en la carpeta `/backups`.
- **Restore (Restauración)**: recuperación de datos a partir de archivos de respaldo, con validación previa de compatibilidad de estructura/esquema y confirmación explícita del usuario bajo transacciones atómicas. Restaurar una colección reemplaza su contenido, así que también hay que restaurar las colecciones que dependen de ella (por ejemplo, restaurar `clientes` exige restaurar también `contratos`, `movimientos_financieros` y todo lo que depende de los contratos); la app lo revisa antes de pedir confirmación.

La cancelación de contratos, el registro de movimientos financieros y la restauración de respaldos se ejecutan dentro de **transacciones reales de MySQL** (`BEGIN` / `COMMIT` / `ROLLBACK`), para que un error a mitad de camino no deje datos inconsistentes.

## Tecnologías y librerías

| Librería                                               | Uso                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| [mysql2](https://www.npmjs.com/package/mysql2)         | Driver de conexión a MySQL con soporte de promesas y transacciones |
| [inquirer](https://www.npmjs.com/package/inquirer)     | Menús y formularios interactivos en consola                        |
| [chalk](https://www.npmjs.com/package/chalk)           | Mensajes de éxito, advertencia y error con color                   |
| [dotenv](https://www.npmjs.com/package/dotenv)         | Carga de variables de entorno (credenciales de BD)                 |
| [dayjs](https://www.npmjs.com/package/dayjs)           | Cálculo y manejo de fechas (vigencia de contratos, reportes)       |
| [cli-table3](https://www.npmjs.com/package/cli-table3) | Tablas legibles en consola para listados y reportes                |

Requisitos: **Node.js 22.13+ o 24+** y **MySQL 8.0 o superior**.

## Instrucciones de instalación y uso

```bash
# 1. Clonar el repositorio
git clone https://github.com/canuxantonio502/alwaysstrong_nodejs_campuslands
cd alwaysstrong_nodejs_campuslands

# 2. Instalar dependencias (las versiones exactas de package-lock.json)
npm ci

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con host, usuario, contraseña y nombre de la base de datos
# (los scripts de sql/ usan always_strong; si cambias DB_NAME, cámbialo también ahí)

# 4. Crear la base de datos y las tablas (crea always_strong si no existe)
mysql -u root -p < sql/ddl.sql

# 4.1 (Opcional) Cargar datos de prueba: 5 clientes, 4 planes, 7 contratos,
#     seguimientos, nutrición y movimientos. Solo sobre una base recién creada.
mysql -u root -p < sql/seed.sql

# 5. Iniciar la aplicación
npm start
```

En **PowerShell** el operador `<` no funciona; los pasos 4 y 4.1 se ejecutan así:

```powershell
cmd /c "mysql -u root -p < sql\ddl.sql"
cmd /c "mysql -u root -p < sql\seed.sql"
```

Si la base se creó antes de que `telefono` admitiera 15 caracteres, hay que correr una vez `sql/migraciones/001-ampliar-telefono.sql` de la misma forma que los scripts anteriores. No borra datos.

Al iniciar, se muestra el menú principal con acceso a Clientes, Planes, Contratos, Seguimientos, Nutrición, Finanzas, Exportar progreso, Backup y Restore. Las fechas se escriben como `AAAA-MM-DD`.

## Desarrollo

```bash
npm test              # Pruebas (no necesitan MySQL)
npm run format        # Aplica el formato con Prettier
npm run format:check  # Revisa el formato sin cambiar archivos
```

GitHub Actions corre `format:check` y las pruebas en Node 22 y 24 en cada pull request y en cada push a `dev` y `main`.

## Estructura del proyecto

```text
alwaysstrong_nodejs_campuslands/
├── .env.example        # Variables de entorno de ejemplo
├── .gitignore
├── .editorconfig, .gitattributes, .prettierrc.json   # Formato del código
├── .github/workflows/ci.yml   # Integración continua: formato y pruebas
├── package.json, package-lock.json
├── app.js              # Punto de entrada: levanta el menú principal
├── backups/            # Respaldos (.json); la app la crea y Git la ignora
├── exports/            # Progresos exportados (.json); la app la crea y Git la ignora
├── config/
│   └── database.js     # Pool de conexiones mysql2 (lee .env con dotenv)
├── models/             # Entidades con validación por campo (POO)
├── repositories/        # Patrón Repository: única capa que ejecuta SQL
│   ├── backupRepository.js     # Operaciones de persistencia y restauración atómica
│   └── ...
├── factory/
│   └── contratoFactory.js  # Patrón Factory: construcción de contratos
├── services/            # Reglas de negocio y transacciones (un servicio por módulo)
│   ├── clienteService.js, planService.js, contratoService.js,
│   ├── seguimientoService.js, nutricionService.js, finanzasService.js
│   ├── exportService.js        # Exportación del progreso de un cliente
│   ├── backupService.js        # Lógica de respaldo completo/parcial y metadatos
│   └── restoreService.js       # Validación de compatibilidad y control de restauración
├── commands/            # Menús inquirer + mensajes chalk por módulo
│   ├── backupCommands.js       # UI interactiva de respaldo
│   ├── restoreCommands.js      # UI interactiva de validación y restauración
│   └── ...
├── utils/
│   ├── consola.js       # Helpers de UI reutilizables (encabezado, pausar)
│   ├── formatters.js    # Formato de fecha y moneda
│   └── validators.js    # Validaciones reutilizables
├── docs/                # Planeación SCRUM (PDF)
├── test/                # Pruebas con node:test, sin base de datos
└── sql/
    ├── ddl.sql           # Definición de tablas y relaciones
    ├── migraciones/      # Cambios para bases que ya existen
    └── seed.sql          # Datos sintéticos para pruebas
```

**Flujo de dependencias**: `commands` → `services` → (`repositories` + `factory`) → `config/database`. Los `commands` solo llaman a `services`, y ningún módulo ejecuta SQL salvo los `repositories`; los servicios abren la transacción y les pasan la conexión.

## Principios SOLID aplicados

- **S — Single Responsibility**: cada capa tiene una única razón de cambio. Los `models` solo validan, los `repositories` solo persisten (incluyendo `backupRepository.js`), los `services` (`backupService.js`, `restoreService.js`, etc.) solo deciden reglas de negocio y los `commands` solo interactúan con el usuario.
- **O — Open/Closed**: el respaldo y la restauración recorren listas de configuración. Agregar una tabla es sumarla a `COLECCIONES_DISPONIBLES` (`backupService.js`) y al orden y las dependencias de `backupRepository.js`, sin tocar la lógica que exporta o inserta.
- **L — Liskov Substitution**: un servicio funciona con cualquier objeto que ofrezca los mismos métodos que su repositorio. Las pruebas lo aprovechan: reemplazan los repositorios de MySQL por otros en memoria.
- **I — Interface Segregation**: la lógica de respaldo y restauración está segregada en componentes específicos (`BackupService` y `RestoreService`) en lugar de acoplar responsabilidades no relacionadas en una sola clase monolítica.
- **D — Dependency Inversion**: todos los `services` reciben sus repositorios en el constructor (con los reales por defecto), así que se pueden probar sin una base de datos. Los que manejan transacciones reciben también el pool de conexiones.

## Patrones de diseño usados y dónde

### Repository

**Dónde**: carpeta `/repositories` (`clienteRepository.js`, `planRepository.js`, `contratoRepository.js`, `seguimientoRepository.js`, `nutricionRepository.js`, `finanzasRepository.js`, `backupRepository.js`).

Encapsula todas las consultas SQL de las entidades y operaciones de respaldo/restauración detrás de métodos de alto nivel, aislando `mysql2` del resto del sistema.

### Factory

**Dónde**: `factory/contratoFactory.js`, usado por `services/contratoService.js`.

Centraliza la construcción de un `Contrato` a partir de un cliente y un plan: calcula `fecha_fin` con `dayjs` sumando la duración del plan, copia el precio base y arma las condiciones — evitando duplicar esa lógica en cada lugar donde se genera un contrato.

## Consideraciones técnicas

- **Transacciones reales**: implementadas en `services/contratoService.js` (cancelación de contrato: cambia el estado y conserva los seguimientos, que son el historial físico del cliente), `services/finanzasService.js` (registro de movimientos financieros) y `repositories/backupRepository.js` (restauración atómica de colecciones con las claves foráneas activas y rollback total ante cualquier falla).
- **Fechas en hora local**: `utils/formatters.js` interpreta `AAAA-MM-DD` a medianoche local. `new Date('2026-09-25')` lo toma como UTC, y en Guatemala (UTC-6) eso guardaba el día anterior.
- **Validaciones por campo**: cada clase en `/models` valida tipo de dato, campos requeridos, formatos y rangos en su propio constructor, antes de que cualquier repository intente persistirla.
- **Variables de entorno**: las credenciales de MySQL nunca se codifican directamente; se leen desde `.env` (excluido del control de versiones vía `.gitignore`).
- **Conventional Commits**: los commits siguen el formato `tipo(ámbito): descripción`, por ejemplo `fix(models): reject invalid dates, states and numbers before saving`.

## Limitaciones conocidas

- **Renovar y finalizar un contrato** no tienen opción propia: se hace desde «Actualizar contrato», cambiando el estado y la fecha de fin a mano. Un contrato vencido tampoco cambia de estado solo.
- **El balance por cliente solo refleja ingresos**, porque los egresos son del gimnasio y no se ligan a un cliente.
- **Correos o nombres de plan repetidos** se rechazan, pero con el mensaje original de MySQL, en inglés.
- **Exportar por nombre** usa el primer cliente que coincida; si hay varios parecidos, conviene usar el ID. Exportar de nuevo reemplaza el archivo anterior de ese cliente.

## Planeación SCRUM

La planeación completa (roles, sprints, requerimientos funcionales/no funcionales e historias de usuario con criterios de aceptación) está documentada en el PDF adjunto al repositorio: [docs/Planeacion_SCRUM_Always-Strong.pdf](docs/Planeacion_SCRUM_Always-Strong.pdf).

## Video de presentación

Video explicando los principios y patrones aplicados, dónde se ubican en el código, y una demo funcional por consola: <https://youtu.be/bOwPztq6V8c>.

---

## Autores

He aquí los responsables de que este proyecto se haya podido llevar a cabo:

- **Antonio Canux** - _Único colaborador_ - [canuxantonio502](https://github.com/canuxantonio502)

### Trainers

- **Eduin Salas** - _Trainer Colombia_ - [esalascampuslands](https://github.com/esalascampuslands)
- **Andre Lopez** - _Trainer Guatemala_ - [anndreloopez012](https://github.com/anndreloopez012)
