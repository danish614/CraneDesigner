using Microsoft.AspNetCore.Mvc;

namespace CraneDesigner.Controllers;

public class HomeController : Controller
{
    public IActionResult Index() => View();
}
