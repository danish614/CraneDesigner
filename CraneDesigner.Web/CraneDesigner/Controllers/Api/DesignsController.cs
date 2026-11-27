using CraneDesigner.Application.Designs;
using CraneDesigner.Application.Export;
using CraneDesigner.Application.Geometry;
using CraneDesigner.Application.Logging;
using CraneDesigner.Shared.Common;
using CraneDesigner.Shared.Designs;
using CraneDesigner.Shared.Geometry;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;

namespace CraneDesigner.Controllers.Api;

[ApiController]
[Route("api/designs")]
[Produces("application/json")]
public class DesignsController : ControllerBase
{
    private readonly IDesignService _designService;
    private readonly IGeometryCalculator _geometry;
    private readonly IDxfExporter _dxf;
    private readonly IValidator<SaveCraneDesignRequest> _validator;
    private readonly IExceptionLogService _exceptionLog;

    public DesignsController(
        IDesignService designService,
        IGeometryCalculator geometry,
        IDxfExporter dxf,
        IValidator<SaveCraneDesignRequest> validator,
        IExceptionLogService exceptionLog)
    {
        _designService = designService;
        _geometry = geometry;
        _dxf = dxf;
        _validator = validator;
        _exceptionLog = exceptionLog;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CraneDesignListItem>>>> List(
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var items = await _designService.ListAsync(search, ct);
        return Ok(ApiResponse<IReadOnlyList<CraneDesignListItem>>.Ok(items));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<CraneDesignDetail>>> Get(int id, CancellationToken ct)
    {
        var detail = await _designService.GetAsync(id, ct);
        if (detail is null)
        {
            return NotFound(ApiResponse<CraneDesignDetail>.Fail("Design not found."));
        }
        return Ok(ApiResponse<CraneDesignDetail>.Ok(detail));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<CraneDesignDetail>>> Create(
        [FromBody] SaveCraneDesignRequest request,
        CancellationToken ct)
    {
        var validation = await _validator.ValidateAsync(request, ct);
        if (!validation.IsValid)
        {
            return BadRequest(ApiResponse<CraneDesignDetail>.Fail(
                validation.Errors.Select(e => e.ErrorMessage).ToList()));
        }

        var (ok, error, data) = await _designService.CreateAsync(request, ct);
        if (!ok)
        {
            return StatusCode(500, ApiResponse<CraneDesignDetail>.Fail(error ?? "Unknown error."));
        }
        return CreatedAtAction(nameof(Get), new { id = data!.Id }, ApiResponse<CraneDesignDetail>.Ok(data));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<CraneDesignDetail>>> Update(
        int id,
        [FromBody] SaveCraneDesignRequest request,
        CancellationToken ct)
    {
        var validation = await _validator.ValidateAsync(request, ct);
        if (!validation.IsValid)
        {
            return BadRequest(ApiResponse<CraneDesignDetail>.Fail(
                validation.Errors.Select(e => e.ErrorMessage).ToList()));
        }

        var (ok, error, data) = await _designService.UpdateAsync(id, request, ct);
        if (!ok)
        {
            if (string.Equals(error, "Design not found.", StringComparison.Ordinal))
            {
                return NotFound(ApiResponse<CraneDesignDetail>.Fail("Design not found."));
            }
            return StatusCode(500, ApiResponse<CraneDesignDetail>.Fail(error ?? "Unknown error."));
        }
        return Ok(ApiResponse<CraneDesignDetail>.Ok(data!));
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        var (ok, error) = await _designService.DeleteAsync(id, ct);
        if (!ok)
        {
            if (string.Equals(error, "Design not found.", StringComparison.Ordinal))
            {
                return NotFound(ApiResponse.Fail("Design not found."));
            }
            return StatusCode(500, ApiResponse.Fail(error ?? "Unknown error."));
        }
        return Ok(ApiResponse.Ok());
    }

    [HttpPost("preview-geometry")]
    public async Task<ActionResult<ApiResponse<GeometryResult>>> PreviewGeometry(
        [FromBody] SaveCraneDesignRequest request,
        CancellationToken ct)
    {
        var validation = await _validator.ValidateAsync(request, ct);
        if (!validation.IsValid)
        {
            return BadRequest(ApiResponse<GeometryResult>.Fail(
                validation.Errors.Select(e => e.ErrorMessage).ToList()));
        }

        try
        {
            var result = _geometry.Compute(request);
            return Ok(ApiResponse<GeometryResult>.Ok(result));
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return StatusCode(500, ApiResponse<GeometryResult>.Fail("Failed to compute geometry."));
        }
    }

    [HttpGet("{id:int}/geometry")]
    public async Task<ActionResult<ApiResponse<GeometryResult>>> Geometry(int id, CancellationToken ct)
    {
        var detail = await _designService.GetAsync(id, ct);
        if (detail is null)
        {
            return NotFound(ApiResponse<GeometryResult>.Fail("Design not found."));
        }

        try
        {
            var result = _geometry.Compute(detail);
            return Ok(ApiResponse<GeometryResult>.Ok(result));
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return StatusCode(500, ApiResponse<GeometryResult>.Fail("Failed to compute geometry."));
        }
    }

    [HttpGet("{id:int}/dxf")]
    public async Task<IActionResult> DownloadDxf(int id, CancellationToken ct)
    {
        var detail = await _designService.GetAsync(id, ct);
        if (detail is null)
        {
            return NotFound(ApiResponse.Fail("Design not found."));
        }

        try
        {
            var geometry = _geometry.Compute(detail);
            var bytes = _dxf.Export(detail, geometry);
            var safeName = string.Concat(detail.Name.Where(c => char.IsLetterOrDigit(c) || c == '_' || c == '-'));
            if (string.IsNullOrEmpty(safeName)) safeName = $"Design-{id}";
            return File(bytes, "application/dxf", $"{safeName}.dxf");
        }
        catch (Exception ex)
        {
            await _exceptionLog.LogAsync(ex);
            return StatusCode(500, ApiResponse.Fail("Failed to export DXF."));
        }
    }
}
