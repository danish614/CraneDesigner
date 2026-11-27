using CraneDesigner.Application.Designs;
using CraneDesigner.Application.Designs.Validators;
using CraneDesigner.Application.Export;
using CraneDesigner.Application.Geometry;
using CraneDesigner.Application.Logging;
using CraneDesigner.Infrastructure;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();

builder.Services.AddDbContext<CraneDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddHttpContextAccessor();

builder.Services.AddScoped<IGeometryCalculator, GeometryCalculator>();
builder.Services.AddScoped<IDesignService, DesignService>();
builder.Services.AddScoped<IDxfExporter, DxfExporter>();
builder.Services.AddScoped<IExceptionLogService, ExceptionLogService>();

builder.Services.AddValidatorsFromAssemblyContaining<SaveCraneDesignRequestValidator>();

builder.Services.Configure<Microsoft.AspNetCore.Mvc.ApiBehaviorOptions>(options =>
{
    options.SuppressModelStateInvalidFilter = true;
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthorization();

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Crane Designer API v1");
    c.RoutePrefix = "swagger";
});

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
