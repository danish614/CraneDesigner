Q1: Who is the user and what do they need?

I built this tool for the sales people and the workers who build the cranes.

When a customer comes with his brief and requirements, the salesperson enters them into the system. The system generates a file (PDF, SVG, or DXF).
The customer keeps this file as a reference when he installs the crane. The workers who build the crane also open the same design and follow the customer requirements.
Think of it as a company tool. Workers, salespeople and engineers can all use it based on their role.

Q2: What did you assume (crane type or inputs or units and ranges) and why?

I chose Single Girder Electric Overhead Travelling Crane because the reference drawing was this type. I stored the same crane information in the database as the default when new open design create they show default values user can easy change. Provided pdf listed a 10-ton capacity and a 25-meter span, so I've used those as the default values.
This is a single girder crane with one main beam and one trolley. I calculate the other dimensions using geometry formulas and reference drawing values.
The user enters these values. All inputs have validation:

Capacity: 1 to 50 tons
Span width: 5,000 to 40,000 mm (5 to 40 m)
Lifting height: 3,000 to 20,000 mm (3 to 20 m)
Hook approach: 500 to 3,000 mm.

All dimensions are in millimeters, and capacity is in metric tons.

Q3: Where did each formula or rule come from and how sure are you?

1) Girder depth: Span / 15. Based on the classical steel beam span to depth ratio rule for simply supported beams. 

Confidence: Medium.

2) Girder width: 300 + 12 × Capacity. Based on a scaled estimate.

Confidence: Low.

3) Flange thickness: 80 mm. Based on typical built up box girder designs.

Confidence: Low.

4) Web thickness: 40 mm. Based on typical built up box girder designs.

Confidence: Low.

5) Trolley width: 1800 + 50 × Capacity. Calibrated using the reference drawing. 

Confidence: Medium.

6) Bridge width: 3500 + 40 × Capacity. Calibrated using the reference drawing.

Confidence: Medium-high.

7) Wall clearance: 235 mm. Directly taken from the reference drawing. 

Confidence: High (based on one reference).

8) Crane weight: 0.3 × Span (m) + 2 tons. Formula gives about 9.5 tons at 25 m. Reference drawing shows 8.9 tons, so there is a gap of 0.6 ton.

Confidence: Medium.

9) Trolley weight: 0.2 + 0.05 × Capacity. Calibrated against the reference value of 0.68 tons at 10 tons. 

Confidence: Medium.

10) Hook block: 450 + 30 × Capacity. Approximation based on DIN 15400 hook size tables. 

Confidence: Low-medium.

11) Wheel load: Calculated using crane weight, rated load, trolley weight, span, minimum hook distance, gravity, and FEM impact factor. Based on static beam analysis with custom FEM factors (M4 = 1.10 to M7 = 1.25). EN 13001 gives more accurate dynamic factors. 

Confidence: Medium.

Some values I took directly from the reference drawing. Others I estimated or checked from engineering references online. Backend calculates, frontend displays.

Q4: What did you leave out on purpose?

Later I want to expand this into a multi-company tool. Each company would see only its own designs. Employees log in based on their role.

Some ideas I want to add later:
1) PDF Export: Right now it is basic. I want a proper PDF with full technical info from the backend.
2) DXF Export: Add all 5 views and more detail.
3) Third-party APIs: Use APIs to help with design generation and calculations.
4) 3D Visualization: A 3D crane model in the browser. Share a link so the customer can inspect it himself.
5) Multi company Support: Each company manages its own designs, employees and customers.
6) Design Revisions: Users can create new versions of a design and compare them.

Not included in current version:

Trolley weight, hoist/travel speed, and power supply are shown in the technical data block as estimates. The user does not enter them.
Full dynamic and impact factor calculations from EN 13001 are not done. I only used the FEM M4 to M7 range with factors 1.10 to 1.25. Real HC1 to HC4 hoisting classes and travel coefficients are not included.
Fatigue analysis, load combinations, and full structural check are not done. This is only a preliminary drawing tool, not a full engineering design system.

Q5: What three questions would you ask their engineers?

1. DXF Compatibility: Which CAD software will open the DXF files: AutoCAD, SolidWorks, FreeCAD, or LibreCAD? The answer decides the DXF version and features I need.

2. Technical Inputs: Can customers give technical inputs like FEM group directly, or does the sales engineer translate customer words (light-duty, medium-duty, heavy-duty) into specs? The answer changes the UI and input workflow.

3. Engineering Standards: Which engineering standard is mandatory for your company: FEM 1.001, EN 13001, ISO, or local building codes? The answer decides the dynamic factors and safety margins I should use.

Q6: What would you do with another week?
1. Unit Tests for GeometryCalculator
Current situation:
Right now there are no test files in the project. Only the implementation code is there.
If I change a formula later, something can break without being noticed.
I already have reference values for a 10 ton, 25 meter crane. Expected crane weight is around 9.5 tons and wheel load is around 73 to 74 kN.

Planned improvement:
I would add unit tests for GeometryCalculator using these reference values. If I change a formula later, the test catches the break.

2. Full Multi-View DXF Export
Current situation:
The DXF currently contains only the front elevation and title block (README.md, line 99).
The SVG drawing already displays five views:
Front Elevation
Section A-A
Plan View
Detail Z
Technical Data Block

CAD users need the same 5 views in the DXF export. Without them, the tool is not useful for their real work.
The layer structure is already in the code, but only one view uses it right now.

Planned improvement

I would add all 5 views to the DXF export to match the SVG. This makes the drawing more useful for CAD users.

3. Revision History and Design Comparison
I would add design revision management. Users can save Version 2, Version 3 of the same design.

Users would be able to:

User can see all old versions.
Side by side compare between two versions.
Each version shows which customer comment caused the change.
User checks the new version before final save.

User can match design changes with customer requests