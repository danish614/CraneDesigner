using CraneDesigner.Shared.Designs;
using FluentValidation;

namespace CraneDesigner.Application.Designs.Validators;

public class SaveCraneDesignRequestValidator : AbstractValidator<SaveCraneDesignRequest>
{
    private static readonly string[] AllowedFemGroups = { "M4", "M5", "M6", "M7" };

    public SaveCraneDesignRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Design name is required.")
            .MaximumLength(200).WithMessage("Design name must be 200 characters or less.");

        RuleFor(x => x.CapacityTons)
            .InclusiveBetween(1, 50)
            .WithMessage("Capacity must be between 1 and 50 tons.");

        RuleFor(x => x.SpanMillimeters)
            .InclusiveBetween(5000, 40000)
            .WithMessage("Span must be between 5000 and 40000 millimetres.");

        RuleFor(x => x.LiftingHeightMillimeters)
            .InclusiveBetween(3000, 20000)
            .WithMessage("Lifting height must be between 3000 and 20000 millimetres.");

        RuleFor(x => x.HookApproachLeftMillimeters)
            .InclusiveBetween(500, 3000)
            .WithMessage("Hook approach left must be between 500 and 3000 millimetres.");

        RuleFor(x => x.HookApproachRightMillimeters)
            .InclusiveBetween(500, 3000)
            .WithMessage("Hook approach right must be between 500 and 3000 millimetres.");

        RuleFor(x => x.FemHoistGroup)
            .NotEmpty().WithMessage("FEM hoist group is required.")
            .Must(value => AllowedFemGroups.Contains(value))
            .WithMessage("FEM hoist group must be one of: M4, M5, M6, M7.");

        RuleFor(x => x.Notes)
            .MaximumLength(1000)
            .WithMessage("Notes must be 1000 characters or less.");

        RuleFor(x => x)
            .Must(x => x.HookApproachLeftMillimeters + x.HookApproachRightMillimeters <= x.SpanMillimeters * 0.6)
            .WithMessage("Combined hook approaches must not exceed 60 percent of the span.")
            .OverridePropertyName("HookApproachTotal");
    }
}
