namespace CraneDesigner.Application.Logging;

public interface IExceptionLogService
{
    Task LogAsync(Exception exception, string? requestPath = null, string? requestMethod = null, string? ipAddress = null);
}
