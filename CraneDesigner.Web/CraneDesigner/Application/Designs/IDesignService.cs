using CraneDesigner.Shared.Designs;

namespace CraneDesigner.Application.Designs;

public interface IDesignService
{
    Task<IReadOnlyList<CraneDesignListItem>> ListAsync(string? search, CancellationToken ct);
    Task<CraneDesignDetail?> GetAsync(int id, CancellationToken ct);
    Task<(bool ok, string? error, CraneDesignDetail? data)> CreateAsync(SaveCraneDesignRequest request, CancellationToken ct);
    Task<(bool ok, string? error, CraneDesignDetail? data)> UpdateAsync(int id, SaveCraneDesignRequest request, CancellationToken ct);
    Task<(bool ok, string? error)> DeleteAsync(int id, CancellationToken ct);
}
