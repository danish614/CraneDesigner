namespace CraneDesigner.Shared.Designs;

public class SaveCraneDesignRequest
{
    public string Name { get; set; } = string.Empty;
    public int CapacityTons { get; set; }
    public int SpanMillimeters { get; set; }
    public int LiftingHeightMillimeters { get; set; }
    public int HookApproachLeftMillimeters { get; set; }
    public int HookApproachRightMillimeters { get; set; }
    public string FemHoistGroup { get; set; } = "M5";
    public string? Notes { get; set; }
}
