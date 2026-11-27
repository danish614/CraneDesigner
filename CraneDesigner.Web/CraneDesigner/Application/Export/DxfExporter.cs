using CraneDesigner.Shared.Designs;
using CraneDesigner.Shared.Geometry;
using netDxf;
using netDxf.Entities;
using netDxf.Header;
using netDxf.Tables;
using netDxf.Units;

namespace CraneDesigner.Application.Export;

public class DxfExporter : IDxfExporter
{
    private const string LayerStructure = "STRUCTURE";
    private const string LayerDimensions = "DIMENSIONS";
    private const string LayerText = "TEXT";
    private const string LayerCentre = "CENTRELINES";

    public byte[] Export(CraneDesignDetail design, GeometryResult geometry)
    {
        var doc = new DxfDocument(DxfVersion.AutoCad2018);
        doc.DrawingVariables.InsUnits = DrawingUnits.Millimeters;

        var structureLayer = new Layer(LayerStructure) { Color = AciColor.Default };
        var dimensionLayer = new Layer(LayerDimensions) { Color = AciColor.Blue };
        var textLayer = new Layer(LayerText) { Color = AciColor.Default };
        var centreLayer = new Layer(LayerCentre) { Color = AciColor.Red, Linetype = Linetype.Center };
        doc.Layers.Add(structureLayer);
        doc.Layers.Add(dimensionLayer);
        doc.Layers.Add(textLayer);
        doc.Layers.Add(centreLayer);

        var span = geometry.SpanMillimeters;
        var liftHeight = geometry.LiftingHeightMillimeters;
        var capacity = geometry.CapacityTons;

        var girderDepth = (int)geometry.GirderDepth.Value;
        var railExtension = (int)geometry.RailExtension.Value;
        var wallClearance = (int)geometry.WallClearance.Value;
        var trolleyWidth = (int)geometry.TrolleyWidth.Value;
        var trolleyHeight = (int)geometry.TrolleyHeight.Value;
        var hookBlock = (int)geometry.HookBlockSize.Value;
        var flange = (int)geometry.FlangeThickness.Value;

        var floorY = 0;
        var girderBottomY = floorY + liftHeight + 500;
        var girderTopY = girderBottomY + girderDepth;
        var railTopY = girderTopY + railExtension;

        var leftX = 0;
        var rightX = span;
        var centreX = span / 2;

        AddLine(doc, structureLayer, leftX - wallClearance - 800, floorY, rightX + wallClearance + 800, floorY);
        AddLine(doc, structureLayer, leftX, floorY, leftX, railTopY);
        AddLine(doc, structureLayer, rightX, floorY, rightX, railTopY);

        AddRect(doc, structureLayer, leftX, girderBottomY, span, girderDepth);
        AddLine(doc, structureLayer, leftX, girderBottomY + flange, rightX, girderBottomY + flange);
        AddLine(doc, structureLayer, leftX, girderTopY - flange, rightX, girderTopY - flange);

        var trolleyLeftX = centreX - trolleyWidth / 2;
        var trolleyBottomY = girderTopY;
        AddRect(doc, structureLayer, trolleyLeftX, trolleyBottomY, trolleyWidth, trolleyHeight);

        var hookTopY = floorY + liftHeight / 2;
        AddLine(doc, structureLayer, centreX - 150, girderBottomY, centreX - 150, hookTopY);
        AddLine(doc, structureLayer, centreX + 150, girderBottomY, centreX + 150, hookTopY);
        AddRect(doc, structureLayer, centreX - hookBlock / 2, hookTopY - hookBlock, hookBlock, hookBlock);

        AddCentreLine(doc, centreLayer, centreX, floorY - 300, centreX, railTopY + 300);

        AddDimensionLabel(doc, dimensionLayer, leftX, railTopY + 800, rightX, railTopY + 800, $"SPAN = {span} mm");
        AddDimensionLabel(doc, dimensionLayer, rightX + wallClearance + 1500, floorY, rightX + wallClearance + 1500, floorY + liftHeight, $"LIFT = {liftHeight} mm");
        AddDimensionLabel(doc, dimensionLayer, leftX - 1500, girderBottomY, leftX - 1500, girderTopY, $"GIRDER = {girderDepth} mm");

        AddLabel(doc, textLayer, centreX, hookTopY - hookBlock - 500, $"{capacity} t", 400);
        AddLabel(doc, textLayer, leftX + 500, floorY - 500, "Floor plus zero", 250);

        AddTitleBlock(doc, textLayer, structureLayer, design, geometry, rightX + wallClearance + 4000, floorY);

        using var ms = new MemoryStream();
        doc.Save(ms);
        return ms.ToArray();
    }

    private static void AddLine(DxfDocument doc, Layer layer, double x1, double y1, double x2, double y2)
    {
        var line = new Line(new Vector2(x1, y1), new Vector2(x2, y2)) { Layer = layer };
        doc.Entities.Add(line);
    }

    private static void AddCentreLine(DxfDocument doc, Layer layer, double x1, double y1, double x2, double y2)
    {
        var line = new Line(new Vector2(x1, y1), new Vector2(x2, y2)) { Layer = layer };
        doc.Entities.Add(line);
    }

    private static void AddRect(DxfDocument doc, Layer layer, double x, double y, double w, double h)
    {
        AddLine(doc, layer, x, y, x + w, y);
        AddLine(doc, layer, x + w, y, x + w, y + h);
        AddLine(doc, layer, x + w, y + h, x, y + h);
        AddLine(doc, layer, x, y + h, x, y);
    }

    private static void AddLabel(DxfDocument doc, Layer layer, double x, double y, string text, double height)
    {
        var mt = new MText(text, new Vector2(x, y), height)
        {
            Layer = layer,
            AttachmentPoint = MTextAttachmentPoint.MiddleCenter
        };
        doc.Entities.Add(mt);
    }

    private static void AddDimensionLabel(DxfDocument doc, Layer layer, double x1, double y1, double x2, double y2, string text)
    {
        AddLine(doc, layer, x1, y1, x2, y2);
        var midX = (x1 + x2) / 2;
        var midY = (y1 + y2) / 2;
        var mt = new MText(text, new Vector2(midX, midY), 250)
        {
            Layer = layer,
            AttachmentPoint = MTextAttachmentPoint.MiddleCenter
        };
        doc.Entities.Add(mt);
    }

    private static void AddTitleBlock(
        DxfDocument doc,
        Layer textLayer,
        Layer structureLayer,
        CraneDesignDetail design,
        GeometryResult geometry,
        double x,
        double y)
    {
        var width = 8000d;
        var height = 5000d;
        AddRect(doc, structureLayer, x, y, width, height);

        var rows = new (string Label, string Value)[]
        {
            ("PROJECT", design.Name),
            ("TYPE", "Single Girder EOT Overhead Crane"),
            ("CAPACITY", $"{design.CapacityTons} t"),
            ("SPAN", $"{design.SpanMillimeters} mm"),
            ("LIFT HEIGHT", $"{design.LiftingHeightMillimeters} mm"),
            ("HOIST GROUP", design.FemHoistGroup),
            ("TROLLEY WEIGHT", $"{geometry.TrolleyWeightTons.Value} t (estimate)"),
            ("CRANE WEIGHT", $"{geometry.CraneWeightTons.Value} t (estimate)"),
            ("MAX WHEEL LOAD", $"{geometry.WheelLoadKn.Value} kN (estimate)"),
            ("DRAWN BY", "Danish Ilyas"),
            ("DATE", DateTime.UtcNow.ToString("yyyy-MM-dd")),
            ("DRAWING NO.", $"CRN-{design.Id:D4}")
        };

        var rowH = height / rows.Length;
        for (int i = 0; i < rows.Length; i++)
        {
            var yRow = y + height - (i + 1) * rowH;
            AddLine(doc, structureLayer, x, yRow, x + width, yRow);
            AddLine(doc, structureLayer, x + 2500, yRow, x + 2500, yRow + rowH);
            AddLabel(doc, textLayer, x + 1250, yRow + rowH / 2, rows[i].Label, 180);
            AddLabel(doc, textLayer, x + 2500 + (width - 2500) / 2, yRow + rowH / 2, rows[i].Value, 180);
        }
    }
}
