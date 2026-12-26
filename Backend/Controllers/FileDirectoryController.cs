using Backend.ApiServices;
using Backend.Communication.Incoming;
using Backend.Communication.Outgoing;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class FileDirectoryController(
    ILogger<FileDirectoryController> logger,
    FileStorageService fileStorageService
    ) : ApiControllerBase<FileStorageService>(logger, fileStorageService)
{
    [Authorize]
    [HttpGet]
    public async Task<IActionResult> GetCategories()
    {
        List<FileDirectoryData> categories = await service.GetFileDirectoriesAsync(LoggedInAccount!);

        return ContentResult(categories);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetFileDirectoryRows()
    {
        List<FileDirectoryRowData> rows = await service.GetFileDirectoryRowsAsync();

        return ContentResult(rows);
    }

    // Adds the row if the path has none yet
    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPut("{*fileDirectoryPath}")]
    public async Task<IActionResult> SaveFileDirectoryRow(string fileDirectoryPath, [FromForm] SaveFileDirectoryRowData form)
    {
        await service.SaveFileDirectoryRowAsync(LoggedInAccount!, fileDirectoryPath, form.Roles);

        return MessageResult("The folder has been saved.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete("{*fileDirectoryPath}")]
    public async Task<IActionResult> RemoveFileDirectoryRow(string fileDirectoryPath)
    {
        await service.RemoveFileDirectoryRowAsync(fileDirectoryPath);

        return MessageResult("The folder has been removed from the list.");
    }
}
