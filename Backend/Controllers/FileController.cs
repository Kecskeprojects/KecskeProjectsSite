using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("api/[controller]/[action]")]
public class FileController(
    ILogger<FileController> logger,
    FileStorageService fileStorageService
    ) : ApiControllerBase<FileStorageService>(logger, fileStorageService)
{
    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetFileList(string? targetPath)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        List<FileData> fileDataList = await service.GetFilesInDirectory(LoggedInAccount!, targetPathDetails);

        return ContentResult(fileDataList);
    }

    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetDirectoryList(string? targetPath)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        List<DirectoryData> directoryDataList = await service.GetDirectoriesInDirectory(LoggedInAccount!, targetPathDetails);

        return ContentResult(directoryDataList);
    }

    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetSingle(string? targetPath)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath, true);
        string? fileRoute = await service.GetFileRoute(LoggedInAccount!, targetPathDetails);

        return fileRoute is not null
            ? PhysicalFile(fileRoute, "application/octet-stream", enableRangeProcessing: true)
            : ErrorResult(StatusCodes.Status404NotFound, "File not found");
    }

    // ASP.NET Core's own request size limit (30,000,000 bytes by default, also under IIS) is off for the upload, so
    // IIS's maxAllowedContentLength in the deployed web.config is the only one, and the frontend's chunk size
    // (VITE_MAX_FILE_UPLOAD_SIZE_IN_GB) has to stay under it. Raising the IIS limit alone still refused every chunk
    // over the default
    [Authorize]
    [HttpPost("{*targetPath}")]
    [DisableFormValueModelBinding]
    [DisableRequestSizeLimit]
    public async Task<IActionResult> Upload([FromRoute] string? targetPath, [FromQuery] long offset, [FromQuery] long? totalSize)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        if (totalSize is null)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "The size of the uploaded file is missing.");
        }

        if (!Request.ContentType?.StartsWith("multipart/form-data", StringComparison.OrdinalIgnoreCase) ?? true)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "The request does not contain valid multipart form data.");
        }

        string? boundary = HeaderUtilities.RemoveQuotes(MediaTypeHeaderValue.Parse(Request.ContentType).Boundary).Value;
        if (string.IsNullOrWhiteSpace(boundary))
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "Missing boundary in multipart form data.");
        }

        CancellationToken cancellationToken = HttpContext.RequestAborted;
        bool isComplete = await service.SaveViaMultipartReaderAsync(LoggedInAccount!, targetPathDetails, offset, totalSize.Value, boundary, Request.Body, cancellationToken);
        return MessageResult(isComplete ? "File uploaded." : "Part of the file received.");
    }
}
