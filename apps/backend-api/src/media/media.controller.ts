import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  ValidationPipe
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { namedUploadUrl } from "@taskedin/shared-types-validation";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import {
  BulkMediaActionDto,
  CreateMediaFolderDto,
  CreateMediaMetadataDto,
  DeleteMediaFolderDto,
  EditMediaImageDto,
  ListMediaQueryDto,
  UpdateMediaFolderDto,
  UpdateMediaMetadataDto,
  UploadMediaDto
} from "./dto/media.dto.js";
import { MAX_MEDIA_UPLOAD_BYTES, MediaService } from "./media.service.js";
import {
  createMediaUploadStorage,
  MediaUploadCleanupInterceptor,
  type UploadedTempMediaFile
} from "./media-upload-temp.js";

function mediaValidationPipe(expectedType: new () => object) {
  return new ValidationPipe({
    expectedType,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });
}

const listMediaQueryPipe = mediaValidationPipe(ListMediaQueryDto);
const createMediaMetadataPipe = mediaValidationPipe(CreateMediaMetadataDto);
const uploadMediaPipe = mediaValidationPipe(UploadMediaDto);
const updateMediaMetadataPipe = mediaValidationPipe(UpdateMediaMetadataDto);
const bulkMediaActionPipe = mediaValidationPipe(BulkMediaActionDto);
const createMediaFolderPipe = mediaValidationPipe(CreateMediaFolderDto);
const updateMediaFolderPipe = mediaValidationPipe(UpdateMediaFolderDto);
const deleteMediaFolderPipe = mediaValidationPipe(DeleteMediaFolderDto);
const editMediaImagePipe = mediaValidationPipe(EditMediaImageDto);

// Project aliases at the HTTP boundary. Storage, editing and audit records keep stable URLs.
function presentMedia<T extends { publicUrl: string | null; fileName: string }>(item: T) {
  return item.publicUrl
    ? { ...item, publicUrl: namedUploadUrl(item.publicUrl, item.fileName) }
    : item;
}

@ApiTags("media")
@ApiBearerAuth()
@Controller("media")
export class MediaController {
  constructor(@Inject(MediaService) private readonly media: MediaService) {}

  @Get()
  @RequirePermissions("media.read")
  async list(@Query(listMediaQueryPipe) query: ListMediaQueryDto) {
    const page = await this.media.list(query);
    return { ...page, items: page.items.map(presentMedia) };
  }

  @Get("options")
  @RequirePermissions("media.read")
  async options() {
    return (await this.media.options()).map(presentMedia);
  }

  @Get("folders")
  @RequirePermissions("media.read")
  folders() {
    return this.media.folders();
  }

  @Post("folders")
  @RequirePermissions("media.write")
  createFolder(
    @Body(createMediaFolderPipe) dto: CreateMediaFolderDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.createFolder(dto, actor?.id);
  }

  @Patch("folders/:id")
  @RequirePermissions("media.write")
  updateFolder(
    @Param("id") id: string,
    @Body(updateMediaFolderPipe) dto: UpdateMediaFolderDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.updateFolder(id, dto, actor?.id);
  }

  @Delete("folders/:id")
  @RequirePermissions("media.write")
  deleteFolder(
    @Param("id") id: string,
    @Body(deleteMediaFolderPipe) dto: DeleteMediaFolderDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.deleteFolder(id, dto, actor?.id);
  }

  @Patch("bulk")
  @RequirePermissions("media.write")
  bulk(
    @Body(bulkMediaActionPipe) dto: BulkMediaActionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.bulkAction(dto, actor?.id);
  }

  @Post("metadata")
  @RequirePermissions("media.write")
  create(
    @Body(createMediaMetadataPipe) dto: CreateMediaMetadataDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.create(dto, actor?.id).then(presentMedia);
  }

  @Post("upload")
  @UseInterceptors(
    MediaUploadCleanupInterceptor,
    FileInterceptor("file", {
      limits: { fileSize: MAX_MEDIA_UPLOAD_BYTES },
      storage: createMediaUploadStorage()
    })
  )
  @RequirePermissions("media.write")
  upload(
    @UploadedFile() file: UploadedTempMediaFile,
    @Body(uploadMediaPipe) dto: UploadMediaDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.upload(file, dto, actor?.id).then(presentMedia);
  }

  @Get(":id/location")
  @RequirePermissions("media.read")
  location(@Param("id") id: string, @Query(listMediaQueryPipe) query: ListMediaQueryDto) {
    return this.media.location(id, query);
  }

  @Get(":id")
  @RequirePermissions("media.read")
  get(@Param("id") id: string) {
    return this.media.get(id).then(presentMedia);
  }

  @Get(":id/usages")
  @RequirePermissions("media.read")
  usages(@Param("id") id: string) {
    return this.media.usages(id);
  }

  @Post(":id/edit")
  @RequirePermissions("media.write")
  editImage(
    @Param("id") id: string,
    @Body(editMediaImagePipe) dto: EditMediaImageDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.editImage(id, dto, actor?.id).then(presentMedia);
  }

  @Patch(":id")
  @RequirePermissions("media.write")
  update(
    @Param("id") id: string,
    @Body(updateMediaMetadataPipe) dto: UpdateMediaMetadataDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.media.update(id, dto, actor?.id).then(presentMedia);
  }

  @Delete(":id/permanent")
  @RequirePermissions("media.write")
  removePermanently(@Param("id") id: string, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.media.removePermanently(id, actor?.id);
  }

  @Delete(":id")
  @RequirePermissions("media.write")
  remove(@Param("id") id: string, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.media.remove(id, actor?.id);
  }
}
