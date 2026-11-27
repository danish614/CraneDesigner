using CraneDesigner.Application.Logging;
using CraneDesigner.Infrastructure;
using CraneDesigner.Infrastructure.DbModels;
using CraneDesigner.Shared.Designs;
using Microsoft.EntityFrameworkCore;

namespace CraneDesigner.Application.Designs;

public class DesignService : IDesignService
{
    private readonly CraneDbContext _db;
    private readonly IExceptionLogService _exceptionLog;

    public DesignService(CraneDbContext db, IExceptionLogService exceptionLog)
    {
        _db = db;
        _exceptionLog = exceptionLog;
    }

    public async Task<IReadOnlyList<CraneDesignListItem>> ListAsync(string? search, CancellationToken ct)
    {
        try
        {
            var query = _db.Designs.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(d => EF.Functions.Like(d.Name, $"%{term}%"));
            }

            return await query
                .OrderByDescending(d => d.UpdatedAtUtc)
                .Select(d => new CraneDesignListItem
                {
                    Id = d.Id,
                    Name = d.Name,
                    CapacityTons = d.CapacityTons,
                    SpanMillimeters = d.SpanMillimeters,
                    LiftingHeightMillimeters = d.LiftingHeightMillimeters,
                    UpdatedAtUtc = d.UpdatedAtUtc
                })
                .ToListAsync(ct);
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return Array.Empty<CraneDesignListItem>();
        }
    }

    public async Task<CraneDesignDetail?> GetAsync(int id, CancellationToken ct)
    {
        try
        {
            return await _db.Designs
                .AsNoTracking()
                .Where(d => d.Id == id)
                .Select(d => Map(d))
                .FirstOrDefaultAsync(ct);
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return null;
        }
    }

    public async Task<(bool ok, string? error, CraneDesignDetail? data)> CreateAsync(SaveCraneDesignRequest request, CancellationToken ct)
    {
        try
        {
            var now = DateTime.UtcNow;
            var entity = new CraneDesign
            {
                Name = request.Name.Trim(),
                CapacityTons = request.CapacityTons,
                SpanMillimeters = request.SpanMillimeters,
                LiftingHeightMillimeters = request.LiftingHeightMillimeters,
                HookApproachLeftMillimeters = request.HookApproachLeftMillimeters,
                HookApproachRightMillimeters = request.HookApproachRightMillimeters,
                FemHoistGroup = request.FemHoistGroup,
                Notes = request.Notes,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            _db.Designs.Add(entity);
            await _db.SaveChangesAsync(ct);

            return (true, null, Map(entity));
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return (false, "Failed to create the design. The incident has been logged.", null);
        }
    }

    public async Task<(bool ok, string? error, CraneDesignDetail? data)> UpdateAsync(int id, SaveCraneDesignRequest request, CancellationToken ct)
    {
        try
        {
            var entity = await _db.Designs.FirstOrDefaultAsync(d => d.Id == id, ct);
            if (entity is null)
            {
                return (false, "Design not found.", null);
            }

            entity.Name = request.Name.Trim();
            entity.CapacityTons = request.CapacityTons;
            entity.SpanMillimeters = request.SpanMillimeters;
            entity.LiftingHeightMillimeters = request.LiftingHeightMillimeters;
            entity.HookApproachLeftMillimeters = request.HookApproachLeftMillimeters;
            entity.HookApproachRightMillimeters = request.HookApproachRightMillimeters;
            entity.FemHoistGroup = request.FemHoistGroup;
            entity.Notes = request.Notes;
            entity.UpdatedAtUtc = DateTime.UtcNow;

            await _db.SaveChangesAsync(ct);
            return (true, null, Map(entity));
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return (false, "Failed to update the design. The incident has been logged.", null);
        }
    }

    public async Task<(bool ok, string? error)> DeleteAsync(int id, CancellationToken ct)
    {
        try
        {
            var entity = await _db.Designs.FirstOrDefaultAsync(d => d.Id == id, ct);
            if (entity is null)
            {
                return (false, "Design not found.");
            }

            _db.Designs.Remove(entity);
            await _db.SaveChangesAsync(ct);
            return (true, null);
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return (false, "Failed to delete the design. The incident has been logged.");
        }
    }

    private static CraneDesignDetail Map(CraneDesign d) => new()
    {
        Id = d.Id,
        Name = d.Name,
        CapacityTons = d.CapacityTons,
        SpanMillimeters = d.SpanMillimeters,
        LiftingHeightMillimeters = d.LiftingHeightMillimeters,
        HookApproachLeftMillimeters = d.HookApproachLeftMillimeters,
        HookApproachRightMillimeters = d.HookApproachRightMillimeters,
        FemHoistGroup = d.FemHoistGroup,
        Notes = d.Notes,
        CreatedAtUtc = d.CreatedAtUtc,
        UpdatedAtUtc = d.UpdatedAtUtc
    };
}
