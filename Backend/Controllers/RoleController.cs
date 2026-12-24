using Backend.Controllers.Base;
using Backend.CustomAttributes;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class RoleController(
    ILogger<RoleController> logger,
    IRoleService roleService
    ) : ApiControllerBase<IRoleService>(logger, roleService)
{
    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetRoles()
    {
        List<string> roleNames = await service.GetRoleNamesAsync();
        return ContentResult(roleNames);
    }
}
