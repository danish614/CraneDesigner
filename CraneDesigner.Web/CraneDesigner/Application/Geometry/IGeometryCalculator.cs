using CraneDesigner.Shared.Designs;
using CraneDesigner.Shared.Geometry;

namespace CraneDesigner.Application.Geometry;

public interface IGeometryCalculator
{
    GeometryResult Compute(SaveCraneDesignRequest request);
    GeometryResult Compute(CraneDesignDetail detail);
}
