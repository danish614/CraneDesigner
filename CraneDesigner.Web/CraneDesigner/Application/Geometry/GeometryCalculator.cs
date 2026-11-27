using CraneDesigner.Shared.Designs;
using CraneDesigner.Shared.Geometry;

namespace CraneDesigner.Application.Geometry;

public class GeometryCalculator : IGeometryCalculator
{
    private const double Gravity = 9.81;

    public GeometryResult Compute(SaveCraneDesignRequest request)
    {
        return Build(
            request.CapacityTons,
            request.SpanMillimeters,
            request.LiftingHeightMillimeters,
            request.HookApproachLeftMillimeters,
            request.HookApproachRightMillimeters,
            request.FemHoistGroup);
    }

    public GeometryResult Compute(CraneDesignDetail detail)
    {
        return Build(
            detail.CapacityTons,
            detail.SpanMillimeters,
            detail.LiftingHeightMillimeters,
            detail.HookApproachLeftMillimeters,
            detail.HookApproachRightMillimeters,
            detail.FemHoistGroup);
    }

    private static GeometryResult Build(
        int capacity,
        int span,
        int liftingHeight,
        int hookL,
        int hookR,
        string femGroup)
    {
        var craneTons = Math.Round((0.3 * span / 1000d + 2) * 10) / 10;
        var trolleyTons = Math.Round((0.2 + 0.05 * capacity) * 10) / 10;
        var minHookApproach = Math.Min(hookL, hookR);
        var payloadKn = (capacity + trolleyTons) * Gravity;
        var nearRailShareKn = payloadKn * (span - minHookApproach) / (double)span;
        var staticWheelLoadKn = craneTons * Gravity / 4 + nearRailShareKn / 2;
        var impactFactor = femGroup switch
        {
            "M4" => 1.10,
            "M5" => 1.15,
            "M6" => 1.20,
            "M7" => 1.25,
            _ => 1.15
        };
        var maxWheelLoadKn = Math.Round(staticWheelLoadKn * impactFactor * 10) / 10;

        return new GeometryResult
        {
            CapacityTons = capacity,
            SpanMillimeters = span,
            LiftingHeightMillimeters = liftingHeight,
            HookApproachLeftMillimeters = hookL,
            HookApproachRightMillimeters = hookR,
            FemHoistGroup = femGroup,

            GirderDepth = new DerivedValue(
                Math.Round((double)span / 15),
                "mm",
                "Estimate: single girder depth is roughly Span / 15 for EOT cranes.",
                true,
                "Span / 15"),

            GirderWidth = new DerivedValue(
                Math.Round(300d + capacity * 12),
                "mm",
                "Estimate: top flange width scaled linearly with capacity.",
                true,
                "300 + 12 x Cap"),

            FlangeThickness = new DerivedValue(
                80,
                "mm",
                "Estimate: typical built-up box girder flange thickness.",
                true,
                "80 (const)"),

            WebThickness = new DerivedValue(
                40,
                "mm",
                "Estimate: typical built-up box girder web thickness.",
                true,
                "40 (const)"),

            TrolleyWidth = new DerivedValue(
                Math.Round(1800d + capacity * 50),
                "mm",
                "Sourced from reference drawing: 1046 + 1229 = 2275 mm for 10 ton trolley.",
                false,
                "1800 + 50 x Cap"),

            TrolleyHeight = new DerivedValue(
                800,
                "mm",
                "Estimate: representative trolley frame height.",
                true,
                "800 (const)"),

            TrolleyWheelDiameter = new DerivedValue(
                Math.Round(300d + capacity * 10),
                "mm",
                "Estimate: wheel diameter scaled with capacity.",
                true,
                "300 + 10 x Cap"),

            HoistWidth = new DerivedValue(
                Math.Round(1000d + capacity * 30),
                "mm",
                "Estimate: hoist housing scaled with capacity.",
                true,
                "1000 + 30 x Cap"),

            HoistHeight = new DerivedValue(
                650,
                "mm",
                "Estimate: hoist housing height typical.",
                true,
                "650 (const)"),

            HookBlockSize = new DerivedValue(
                Math.Round(450d + capacity * 30),
                "mm",
                "Approximate from DIN 15400 hook size tables for the given capacity.",
                true,
                "450 + 30 x Cap"),

            EndTruckLength = new DerivedValue(
                Math.Round(2500d + capacity * 30),
                "mm",
                "Estimate: end truck length scaled with capacity.",
                true,
                "2500 + 30 x Cap"),

            EndTruckHeight = new DerivedValue(
                600,
                "mm",
                "Estimate: end truck frame height.",
                true,
                "600 (const)"),

            BridgeWidth = new DerivedValue(
                Math.Round(3500d + capacity * 40),
                "mm",
                "Sourced from reference drawing: 3900 to 4310 mm range at 10 ton.",
                false,
                "3500 + 40 x Cap"),

            RailExtension = new DerivedValue(
                1500,
                "mm",
                "Estimate: column extension above girder for end stop zone.",
                true,
                "1500 (const)"),

            WallClearance = new DerivedValue(
                235,
                "mm",
                "Sourced from reference drawing minimum wall clearance.",
                false,
                "235 (ref const)"),

            TrolleyWeightTons = new DerivedValue(
                trolleyTons,
                "t",
                "Estimate: 0.2 ton base plus 0.05 ton per capacity ton. Calibrated to reference 0.68 t trolley at 10 t.",
                true,
                "0.2 + 0.05 x Cap"),

            CraneWeightTons = new DerivedValue(
                craneTons,
                "t",
                "Estimate: 0.3 tons per metre of span plus 2 ton base.",
                true,
                "0.3 x Span(m) + 2"),

            WheelLoadKn = new DerivedValue(
                maxWheelLoadKn,
                "kN",
                $"Estimate: max wheel load with FEM impact factor. Static part = crane weight / 4 wheels + payload near rail / 2 wheels (trolley at min hook approach). Multiplied by FEM dynamic factor: M4=1.10, M5=1.15, M6=1.20, M7=1.25. Current factor for {femGroup} = {impactFactor}.",
                true,
                $"(Crane*g/4 + NearRail/2) x {impactFactor} (FEM-k)")
        };
    }
}
