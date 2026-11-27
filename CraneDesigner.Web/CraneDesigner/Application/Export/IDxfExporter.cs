using CraneDesigner.Shared.Designs;
using CraneDesigner.Shared.Geometry;

namespace CraneDesigner.Application.Export;

public interface IDxfExporter
{
    byte[] Export(CraneDesignDetail design, GeometryResult geometry);
}
