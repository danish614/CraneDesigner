using CraneDesigner.Infrastructure;
using CraneDesigner.Infrastructure.DbModels;
using Microsoft.AspNetCore.Http;

namespace CraneDesigner.Application.Logging;

public class ExceptionLogService : IExceptionLogService
{
    private readonly CraneDbContext _db;
    private readonly IHttpContextAccessor _http;
    private readonly ILogger<ExceptionLogService> _logger;

    public ExceptionLogService(CraneDbContext db, IHttpContextAccessor http, ILogger<ExceptionLogService> logger)
    {
        _db = db;
        _http = http;
        _logger = logger;
    }

    public async Task LogAsync(Exception exception, string? requestPath = null, string? requestMethod = null, string? ipAddress = null)
    {
        try
        {
            var ctx = _http.HttpContext;
            var entry = new ExceptionLog
            {
                MessageText = Trim(exception.Message, 2000),
                StackTrace = Trim(exception.StackTrace, 8000),
                Source = Trim(exception.Source, 500),
                InnerException = Trim(exception.InnerException?.ToString(), 4000),
                RequestPath = Trim(requestPath ?? ctx?.Request?.Path.ToString(), 500),
                RequestMethod = Trim(requestMethod ?? ctx?.Request?.Method, 10),
                IpAddress = Trim(ipAddress ?? ctx?.Connection?.RemoteIpAddress?.ToString(), 45),
                CreatedAtUtc = DateTime.UtcNow
            };

            _db.ExceptionLogs.Add(entry);
            await _db.SaveChangesAsync();
        }
        catch (Exception loggingFailure)
        {
            _logger.LogError(loggingFailure, "Failed to persist exception log. Original error: {OriginalMessage}", exception.Message);
        }
    }

    private static string? Trim(string? value, int max)
    {
        if (string.IsNullOrEmpty(value)) return value;
        return value.Length <= max ? value : value.Substring(0, max);
    }
}
