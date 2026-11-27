# Crane Designer

Take home task for Modern Crane Co.

Parametric 2D drawing generator for a single girder EOT overhead crane.
Save, list, reopen, edit. Export as SVG or DXF.

By Danish Ilyas.

## Run

Needs .NET 9 SDK.

```powershell
cd CraneDesigner.Web\CraneDesigner
dotnet run
```

Open: http://localhost:5170
Swagger: http://localhost:5170/swagger

## Stack

- ASP.NET Core 9 MVC (server + API in one project)
- EF Core 9 + SQLite (file at `CraneDesigner/crane.db`)
- FluentValidation (needed for the combined hook approach vs span rule)
- Razor view + Bootstrap 5 shell + plain JS. No bundler.
- SVG drawing built by hand in `wwwroot/js/crane-designer.js` (class `DrawingBuilder`). No MakerJs, no D3.
- netDxf for the DXF export.
- Swashbuckle for Swagger.

Tried MakerJs first. Did not fit engineering drawing conventions. See `AI_LOG.md`.

## DB reset

```powershell
del crane.db
sqlite3 crane.db ".read SQL\001_schema.sql"
```

Schema is raw SQL at `SQL/001_schema.sql`. Two tables, seed row included.
No EF migrations folder.

## Endpoints

All under `/api/designs`.

```
GET     ?search=            list, optional name filter
GET     {id}                 read one
POST                         create
PUT     {id}                 update
DELETE  {id}                 delete
POST    preview-geometry     derived values, no save
GET     {id}/geometry        derived values for saved design
GET     {id}/dxf             DXF file download
```

Shared envelope: `ApiResponse<T> { success, data, error, validationErrors }`.

## Validation rules

File: `Application/Designs/Validators/SaveCraneDesignRequestValidator.cs`.

| Field | Rule |
|---|---|
| Name | required, max 200 |
| Capacity | 1 to 50 t |
| Span | 5000 to 40000 mm |
| Lift | 3000 to 20000 mm |
| HookApproachLeft | 500 to 3000 mm |
| HookApproachRight | 500 to 3000 mm |
| FemHoistGroup | M4, M5, M6 or M7 |
| hookL + hookR | <= 0.6 * span |
| Notes | max 1000 |

Form inputs have the same bounds. Server revalidates every POST, PUT and preview call.

## Engineering honesty

Each derived value in `GeometryResult` carries two extra fields:

- `source` : one line explanation of where the number came from
- `isEstimate` : `true` or `false`

UI tags each row `EST` or `REF`. Same source string lands in the DXF title block.

FEM group drives a dynamic factor on the max wheel load: M4 = 1.10,
M5 = 1.15, M6 = 1.20, M7 = 1.25. Pick a different duty class and the number
on the plan view changes. The source string on `WheelLoadKn` spells out the
split between the static part and the FEM factor.

See `DECISIONS.md`.

## Not in scope

- Auth, users, multi tenancy. Brief does not ask.
- Undo / history. Updates overwrite.
- Full DXF of all five views. DXF is front elevation + title block only.
- PDF export.
- Other crane types. Single girder EOT only.
- Trolley weight, hoist speed, travel speed, power supply as user inputs.
  Shown as estimates in the technical data block.
- Impact and dynamic factors on the wheel load. Static max only.

Drawing is tagged `Preliminary drawing, not for construction.`

## Layout

```
CraneDesigner.Web/
  CraneDesigner.Web.sln
  CLAUDE.md
  README.md
  AI_LOG.md
  DECISIONS.md                   written by Danish, no AI
  CraneDesigner/
    Program.cs
    appsettings.json
    crane.db                     seeded SQLite file
    SQL/001_schema.sql
    Application/
      Designs/                   service, validators, DTOs
      Export/                    DXF exporter
      Geometry/                  derived dimension calculator
      Logging/                   persisted exception log
    Controllers/
      HomeController.cs
      Api/DesignsController.cs
    Infrastructure/
      CraneDbContext.cs
      Converters/UtcValueConverter.cs
      DbModels/
    Shared/
      Common/ApiResponse.cs
      Designs/
      Geometry/
    Views/Home/Index.cshtml
    wwwroot/
      css/crane-designer.css
      js/crane-designer.js       SVG DrawingBuilder
```

## Time

~10 h total.

```
MakerJs test page, dropped                              2.5
Brief + reference drawing, crane type decision          0.5
Scaffold, API, validation, persistence                  2.0
Geometry calc + source strings                          1.0
SVG DrawingBuilder + dimensions + title block           2.0
DXF export                                              1.0
Loader + wheel load fix + README + AI_LOG + cleanup     1.0
```
