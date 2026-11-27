namespace CraneDesigner.Shared.Designs;

public class CraneDesignListItem
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int CapacityTons { get; set; }
    public int SpanMillimeters { get; set; }
    public int LiftingHeightMillimeters { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}
