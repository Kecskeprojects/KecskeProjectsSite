using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Backend.Tools;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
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
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileDirectoryList(string fileDirectoryPath)
    {
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectoriesAsync(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(fileDirectories);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileList(string fileDirectoryPath)
    {
        List<FileData> files = await service.GetFilesAsync(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(files);
    }

    // The name is in the query: IIS refuses some in a path, such as "web.config". The player asks for the size with HEAD
    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    [HttpHead("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetSingle(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        FileInfo file = await service.GetFileAsync(LoggedInAccount!, fileDirectoryPath, fileName);

        // The browser asks each time whether the file has changed: left to itself, it shows an old one for days
        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, NoCache = true };
        return PhysicalFile(file.FullName, "application/octet-stream", file.Name, enableRangeProcessing: true);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetThumbnail(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        string thumbnailPath = await service.GetThumbnailPathAsync(LoggedInAccount!, fileDirectoryPath, fileName, HttpContext.RequestAborted);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, MaxAge = MediaConstants.ThumbnailBrowserCacheAge };
        return PhysicalFile(thumbnailPath, "image/jpeg");
    }

    // IIS's maxAllowedContentLength is the limit: ASP.NET Core's own would refuse a chunk over 30 MB
    [Authorize]
    [HttpPost("{*fileDirectoryPath}")]
    [DisableRequestSizeLimit]
    public async Task<IActionResult> Upload(string fileDirectoryPath, [FromQuery] string? fileName, [FromQuery] long offset, [FromQuery, BindRequired] long totalSize)
    {
        bool isComplete = await service.SaveUploadChunkAsync(LoggedInAccount!, fileDirectoryPath, fileName, offset, totalSize, Request.Body, HttpContext.RequestAborted);
        if (isComplete)
        {
            Logger.LogInformation($"'{fileName}' ({totalSize} bytes) was uploaded to '{fileDirectoryPath}' by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        }

        return MessageResult(isComplete ? "File uploaded." : "Part of the file received.");
    }
}
