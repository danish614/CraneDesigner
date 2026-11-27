using CraneDesigner.Infrastructure.Converters;
using CraneDesigner.Infrastructure.DbModels;
using Microsoft.EntityFrameworkCore;

namespace CraneDesigner.Infrastructure;

public class CraneDbContext : DbContext
{
    public CraneDbContext(DbContextOptions<CraneDbContext> options) : base(options) { }

    public DbSet<CraneDesign> Designs => Set<CraneDesign>();
    public DbSet<ExceptionLog> ExceptionLogs => Set<ExceptionLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var utc = new UtcValueConverter();

        modelBuilder.Entity<CraneDesign>(entity =>
        {
            entity.ToTable("CraneDesigns");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).ValueGeneratedOnAdd();

            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.CapacityTons).IsRequired();
            entity.Property(x => x.SpanMillimeters).IsRequired();
            entity.Property(x => x.LiftingHeightMillimeters).IsRequired();
            entity.Property(x => x.HookApproachLeftMillimeters).IsRequired();
            entity.Property(x => x.HookApproachRightMillimeters).IsRequired();
            entity.Property(x => x.FemHoistGroup).HasMaxLength(4).IsRequired().HasDefaultValue("M5");
            entity.Property(x => x.Notes).HasMaxLength(1000);
            entity.Property(x => x.CreatedAtUtc).HasConversion(utc).IsRequired();
            entity.Property(x => x.UpdatedAtUtc).HasConversion(utc).IsRequired();

            entity.HasIndex(x => x.Name);
            entity.HasIndex(x => x.UpdatedAtUtc);
        });

        modelBuilder.Entity<ExceptionLog>(entity =>
        {
            entity.ToTable("ExceptionLogs");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).ValueGeneratedOnAdd();

            entity.Property(x => x.MessageText).HasMaxLength(2000).IsRequired();
            entity.Property(x => x.StackTrace).HasMaxLength(8000);
            entity.Property(x => x.Source).HasMaxLength(500);
            entity.Property(x => x.InnerException).HasMaxLength(4000);
            entity.Property(x => x.RequestPath).HasMaxLength(500);
            entity.Property(x => x.RequestMethod).HasMaxLength(10);
            entity.Property(x => x.IpAddress).HasMaxLength(45);
            entity.Property(x => x.CreatedAtUtc).HasConversion(utc).IsRequired();

            entity.HasIndex(x => x.CreatedAtUtc);
        });

        base.OnModelCreating(modelBuilder);
    }
}
