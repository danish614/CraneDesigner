namespace CraneDesigner.Shared.Common;

public class ApiResponse
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public IReadOnlyList<string>? ValidationErrors { get; set; }

    public static ApiResponse Ok() => new() { Success = true };
    public static ApiResponse Fail(string error) => new() { Success = false, Error = error };
    public static ApiResponse Fail(IReadOnlyList<string> errors) => new() { Success = false, ValidationErrors = errors };
}

public class ApiResponse<T> : ApiResponse
{
    public T? Data { get; set; }

    public static ApiResponse<T> Ok(T data) => new() { Success = true, Data = data };
    public new static ApiResponse<T> Fail(string error) => new() { Success = false, Error = error };
    public new static ApiResponse<T> Fail(IReadOnlyList<string> errors) => new() { Success = false, ValidationErrors = errors };
}
