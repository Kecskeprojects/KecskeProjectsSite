using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class FileController(
    ILogger<FileController> logger,
    FileStorageService fileStorageService
    ) : ApiControllerBase<FileStorageService>(logger, fileStorageService)
{
    [Authorize]
    [HttpGet]
    public async Task<IActionResult> GetCategories()
    {
        List<FileDirectoryData> categories = await service.GetFileDirectories(LoggedInAccount!);

        return ContentResult(categories);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileDirectoryList(string fileDirectoryPath)
    {
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(fileDirectories);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileList(string fileDirectoryPath)
    {
        List<FileData> files = await service.GetFiles(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(files);
    }

    // The name is in the query: IIS refuses some in a path, such as "web.config". The player asks for the size with HEAD
    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    [HttpHead("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetSingle(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        FileInfo file = await service.GetFile(LoggedInAccount!, fileDirectoryPath, fileName);

        // The browser asks each time whether the file has changed: left to itself, it shows an old one for days
        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, NoCache = true };
        return PhysicalFile(file.FullName, "application/octet-stream", file.Name, enableRangeProcessing: true);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetThumbnail(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        string thumbnailPath = await service.GetThumbnailPath(LoggedInAccount!, fileDirectoryPath, fileName, HttpContext.RequestAborted);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, MaxAge = MediaConstants.ThumbnailBrowserCacheAge };
        return PhysicalFile(thumbnailPath, "image/jpeg");
    }

    // IIS's maxAllowedContentLength is the limit: ASP.NET Core's own would refuse a chunk over 30 MB
    [Authorize]
    [HttpPost("{*fileDirectoryPath}")]
    [DisableRequestSizeLimit]
    public async Task<IActionResult> Upload(string fileDirectoryPath, [FromQuery] string? fileName, [FromQuery] long offset, [FromQuery] long? totalSize)
    {
        if (totalSize is null)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "The size of the uploaded file is missing.");
        }

        bool isComplete = await service.SaveUploadChunk(LoggedInAccount!, fileDirectoryPath, fileName, offset, totalSize.Value, Request.Body, HttpContext.RequestAborted);
        return MessageResult(isComplete ? "File uploaded." : "Part of the file received.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetFileDirectoryRows()
    {
        List<FileDirectoryRowData> rows = await service.GetFileDirectoryRows();

        return ContentResult(rows);
    }

    // Adds the row if the path has none yet
    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPut("{*fileDirectoryPath}")]
    public async Task<IActionResult> SaveFileDirectoryRow(string fileDirectoryPath, [FromForm] List<string> roles)
    {
        await service.SaveFileDirectoryRow(LoggedInAccount!, fileDirectoryPath, roles);

        return MessageResult("The folder has been saved.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete("{*fileDirectoryPath}")]
    public async Task<IActionResult> RemoveFileDirectoryRow(string fileDirectoryPath)
    {
        await service.RemoveFileDirectoryRow(fileDirectoryPath);

        return MessageResult("The folder has been removed from the list.");
    }
}
