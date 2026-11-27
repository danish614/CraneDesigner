# AI_LOG

Author: Danish Ilyas

## Tools

Claude (through the Claude Code CLI) for most of the C# code, the SVG drawing
class, the netDxf exporter, the README, and this log. Visual Studio 2022 to
run and debug. sqlite3 and DB Browser for SQLite to look at the data. The
reference drawing in the brief PDF was my ground truth for span, lift, wall
clearance, bridge width, trolley span, crane weight and wheel load.

DECISIONS.md I wrote by hand. No AI there.

## What I tried before this project

My first attempt was not this ASP.NET project. I started with a single HTML
page and MakerJs because the demos looked clean. I spent a couple of hours on
it. That first try is still in the repo root as `makerjs.js` and `test.html`,
I left it there rather than deleting it so you can see where I started.

MakerJs is fine for drawing shapes but it kept fighting me on engineering
drawing conventions. Proper dimension lines with arrow heads and extension
lines were awkward. Layers and a title block meant stacking SVG groups on
top of its output anyway. At that point I was fighting the library more than
using it, so I dropped it, kept what I had learned about the SVG structure,
and rewrote the drawing code as a plain `DrawingBuilder` class in vanilla JS.
That is what `wwwroot/js/crane-designer.js` is now.

After the viewer was working on its own, I wrapped everything into an ASP.NET
Core 9 project because the brief asks for a real backend, server side
validation and saved designs. The HTML prototype became the Razor view and
the drawing class got a server side partner that computes the derived
dimensions.

## Key prompts

1. Scaffold an ASP.NET Core 9 MVC project with EF Core SQLite, a service
   layer between controllers and `DbContext`, DTOs separate from entities,
   FluentValidation, Swagger, and an API controller at `/api/designs` with
   list, get, create, update, delete, preview geometry, and DXF download.
2. Design a geometry calculator that takes capacity, span, lifting height,
   hook approach left and right, and FEM group, and returns every derived
   dimension as a record with value, unit, source string and `isEstimate`
   flag, so the UI can tag estimates in a Derived Dimensions panel.
3. Rewrite the MakerJs prototype as a vanilla JS class `DrawingBuilder` that
   renders front elevation, section view A-A, plan view, detail Z and a
   technical data block into one SVG, with proper dimension lines, extension
   lines and arrow markers. No drawing library.
4. Write a netDxf exporter that puts structure, dimensions, text and
   centrelines on separate layers so AutoCAD and LibreCAD can toggle them,
   and add a title block with capacity, span, lift, FEM group and drawing
   number.
5. Add a FluentValidation rule that rejects combined hook approach greater
   than 60 percent of span, with the property name overridden to
   `HookApproachTotal` so the error shows against the pair, not against one
   field.

## Where the AI was wrong

The wheel load formula.

Claude first gave me `(capacity + craneWeight) * g / 4` and the SVG label
said `MAX STATIC WHEEL LOAD`. For the reference 10 t by 25 m crane that
formula gave about 46 kN. The reference drawing in the brief shows 74.8 kN
for the same capacity and span, so there was a 28 kN gap.

That is not an estimate gap. Dividing total weight by four is the average
wheel load, not the max. In an EOT crane the trolley is a point load that
can sit near one rail, so the near rail ends up carrying most of the payload
and the two wheels on that end share it. Different thing.

I replaced the formula with crane weight shared on 4 wheels plus the near
rail share of the payload divided by 2:

```
(craneWeight * g / 4) + ((rated + trolley) * g * (span - minHookApproach) / span) / 2
```

Trolley weight is a small estimate on top of the user inputs, 0.2 ton base
plus 0.05 ton per capacity ton, calibrated to the reference 0.68 t trolley
at 10 t capacity. For the reference inputs the new formula gives about
73.9 kN. Close enough. The remaining gap is impact and dynamic factors that
I did not model.

I also made `TrolleyWeightTons` visible in the Derived Dimensions panel. If
a value feeds the wheel load calculation it should be in the UI too, not
hidden inside the server code.

After the wheel load story I noticed FEM group was sitting in the form doing
nothing. User could pick M4 or M7 and no number on the drawing moved. That
looked wrong for a duty class input. I added a FEM dynamic factor on top of
the static wheel load: M4 = 1.10, M5 = 1.15, M6 = 1.20, M7 = 1.25. The label
changed from `MAX STATIC WHEEL LOAD` to `MAX WHEEL LOAD (DYNAMIC)` and the
source string now spells out which factor is applied for the current class.
With this in place the reference 74.8 kN no longer matches directly because
the reference is a static number, but the FEM input is doing real work and
the source string explains the split.
