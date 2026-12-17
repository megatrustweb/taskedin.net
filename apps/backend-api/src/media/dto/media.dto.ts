import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from "class-validator";

export const mediaCategories = [
  "IMAGE",
  "VIDEO",
  "DOCUMENT",
  "PDF",
  "ICON",
  "LOGO",
  "COMPANY_PROFILE",
  "OG_IMAGE",
  "OTHER",
  "FAVICON"
] as const;

export const mediaFileTypes = ["IMAGE", "VIDEO", "DOCUMENT"] as const;
export const mediaPageSizeOptions = [10, 20, 50, 100, 200] as const;
export const mediaSortOptions = ["updated-desc", "updated-asc", "name-asc", "name-desc"] as const;

export type MediaCategoryValue = (typeof mediaCategories)[number];
export type MediaFileTypeValue = (typeof mediaFileTypes)[number];

const trimString = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class ListMediaQueryDto {
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(mediaFileTypes)
  fileType?: MediaFileTypeValue;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.split(",").filter(Boolean) : value
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(mediaCategories.length)
  @IsIn(mediaCategories, { each: true })
  categories?: MediaCategoryValue[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  folder?: string;

  @IsOptional()
  @IsIn(mediaSortOptions)
  sort: (typeof mediaSortOptions)[number] = "updated-desc";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(mediaPageSizeOptions)
  pageSize: (typeof mediaPageSizeOptions)[number] = 20;
}

export class CreateMediaMetadataDto {
  @IsIn(mediaCategories)
  category!: MediaCategoryValue;

  @IsString()
  storageKey!: string;

  @IsString()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  mimeType!: string;

  @IsInt()
  @Min(1)
  fileSize!: number;

  @IsOptional()
  @IsString()
  bucket?: string;

  @IsOptional()
  @IsString()
  publicUrl?: string;

  @IsOptional()
  @IsUUID()
  folderId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextEn?: string;
}

export class UploadMediaDto {
  @IsOptional()
  @IsUUID()
  folderId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  titleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  titleEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  captionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  captionEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionEn?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  width?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  height?: number;
}

export class UpdateMediaMetadataDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsUUID()
  folderId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altTextEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  titleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  titleEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  captionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  captionEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionEn?: string;
}

export class BulkMediaActionDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  ids!: string[];

  @IsIn(["MOVE", "DELETE_PERMANENT"])
  action!: "MOVE" | "DELETE_PERMANENT";

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsUUID()
  folderId?: string | null;
}

export class CreateMediaFolderDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class UpdateMediaFolderDto {
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsUUID()
  parentId?: string | null;
}

export class DeleteMediaFolderDto {
  @IsOptional()
  @IsIn(["MOVE_CONTENTS", "DELETE_CONTENTS"])
  mode?: "MOVE_CONTENTS" | "DELETE_CONTENTS";

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsUUID()
  destinationFolderId?: string | null;
}

export class EditMediaImageOperationDto {
  @IsIn([0, 90, 180, 270])
  rotation: 0 | 90 | 180 | 270 = 0;

  @IsBoolean()
  flipHorizontal = false;

  @IsBoolean()
  flipVertical = false;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  cropX?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  cropY?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  cropWidth?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  cropHeight?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  resizeWidth?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  resizeHeight?: number;
}

export class EditMediaImageDto extends EditMediaImageOperationDto {
  @IsIn(["REPLACE", "COPY"])
  saveMode!: "REPLACE" | "COPY";

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => EditMediaImageOperationDto)
  operations?: EditMediaImageOperationDto[];
}
