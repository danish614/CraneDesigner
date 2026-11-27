namespace CraneDesigner.Shared.Geometry;

public record DerivedValue(double Value, string Unit, string Source, bool IsEstimate, string Formula);

public class GeometryResult
{
    public int CapacityTons { get; set; }
    public int SpanMillimeters { get; set; }
    public int LiftingHeightMillimeters { get; set; }
    public int HookApproachLeftMillimeters { get; set; }
    public int HookApproachRightMillimeters { get; set; }
    public string FemHoistGroup { get; set; } = "M5";

    public DerivedValue GirderDepth { get; set; } = default!;
    public DerivedValue GirderWidth { get; set; } = default!;
    public DerivedValue FlangeThickness { get; set; } = default!;
    public DerivedValue WebThickness { get; set; } = default!;
    public DerivedValue TrolleyWidth { get; set; } = default!;
    public DerivedValue TrolleyHeight { get; set; } = default!;
    public DerivedValue TrolleyWheelDiameter { get; set; } = default!;
    public DerivedValue HoistWidth { get; set; } = default!;
    public DerivedValue HoistHeight { get; set; } = default!;
    public DerivedValue HookBlockSize { get; set; } = default!;
    public DerivedValue EndTruckLength { get; set; } = default!;
    public DerivedValue EndTruckHeight { get; set; } = default!;
    public DerivedValue BridgeWidth { get; set; } = default!;
    public DerivedValue RailExtension { get; set; } = default!;
    public DerivedValue WallClearance { get; set; } = default!;
    public DerivedValue TrolleyWeightTons { get; set; } = default!;
    public DerivedValue CraneWeightTons { get; set; } = default!;
    public DerivedValue WheelLoadKn { get; set; } = default!;
}
