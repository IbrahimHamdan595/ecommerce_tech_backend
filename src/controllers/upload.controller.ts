import { BadRequestError } from '../middleware/error';

const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN || '';
const CLOUDFLARE_IMAGE_DOMAIN = process.env.CLOUDFLARE_IMAGE_DOMAIN || '';

interface CloudflareResponse {
  result?: {
    id?: string;
    uploadURL?: string;
  };
  messages?: Array<{ message: string }>;
}

class UploadController {
  private getAuthHeaders() {
    return {
      'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json',
    };
  }

  async getUploadUrl() {
    if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
      throw new BadRequestError('Cloudflare Images not configured');
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/images/v1/direct_upload`,
      {
        method: 'POST',
        headers: this.getAuthHeaders(),
      }
    );

    if (!response.ok) {
      const error = await response.json() as CloudflareResponse;
      throw new BadRequestError(error.messages?.[0]?.message || 'Failed to create upload URL');
    }

    const data = await response.json() as CloudflareResponse;

    return {
      uploadURL: data.result?.uploadURL || '',
      imageID: data.result?.id || '',
    };
  }

  async uploadImage(file: Buffer, filename: string) {
    if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
      throw new BadRequestError('Cloudflare Images not configured');
    }

    const uploadInfo = await this.getUploadUrl();

    const formData = new FormData();
    formData.append('file', new Blob([file]), filename);

    const uploadResponse = await fetch(uploadInfo.uploadURL, {
      method: 'POST',
      body: formData,
    });

    if (!uploadResponse.ok) {
      throw new BadRequestError('Failed to upload image');
    }

    const imageUrl = `https://${CLOUDFLARE_IMAGE_DOMAIN}/${uploadInfo.imageID}`;

    return {
      id: uploadInfo.imageID,
      url: imageUrl,
      message: 'Image uploaded successfully',
    };
  }

  async deleteImage(imageId: string) {
    if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
      throw new BadRequestError('Cloudflare Images not configured');
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/images/v1/${imageId}`,
      {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      }
    );

    if (!response.ok) {
      const error = await response.json() as CloudflareResponse;
      throw new BadRequestError(error.messages?.[0]?.message || 'Failed to delete image');
    }

    return { message: 'Image deleted successfully' };
  }

  getImageVariant(imageId: string) {
    const baseUrl = `https://${CLOUDFLARE_IMAGE_DOMAIN}`;

    return {
      original: `${baseUrl}/${imageId}`,
      thumbnail: `${baseUrl}/${imageId}/width=200`,
      medium: `${baseUrl}/${imageId}/width=400`,
      large: `${baseUrl}/${imageId}/width=800`,
    };
  }
}

export default new UploadController();